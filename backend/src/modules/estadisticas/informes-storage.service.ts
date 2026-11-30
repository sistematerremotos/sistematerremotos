import { Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { mkdir, readFile, writeFile } from 'fs/promises';
import { basename, join } from 'path';

@Injectable()
export class InformesStorageService {
  private readonly dirLocal = join(process.cwd(), 'storage', 'informes');

  private get usaSupabase(): boolean {
    return Boolean(
      process.env.SUPABASE_URL &&
        process.env.SUPABASE_SERVICE_ROLE_KEY &&
        process.env.SUPABASE_STORAGE_BUCKET,
    );
  }

  private rutaApi(tipo: 'object' | 'authenticated', ruta: string): string {
    const base = process.env.SUPABASE_URL!.replace(/\/$/, '');
    const bucket = encodeURIComponent(process.env.SUPABASE_STORAGE_BUCKET!);
    const objeto = ruta
      .split('/')
      .map((parte) => encodeURIComponent(parte))
      .join('/');
    return `${base}/storage/v1/object/${tipo === 'authenticated' ? 'authenticated/' : ''}${bucket}/${objeto}`;
  }

  private headers(): Record<string, string> {
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    return { apikey: key, Authorization: `Bearer ${key}` };
  }

  async guardar(ruta: string, buffer: Buffer, mime: string): Promise<string> {
    if (!this.usaSupabase) {
      await mkdir(this.dirLocal, { recursive: true });
      const archivo = basename(ruta);
      await writeFile(join(this.dirLocal, archivo), buffer);
      return archivo;
    }

    const response = await fetch(this.rutaApi('object', ruta), {
      method: 'POST',
      headers: { ...this.headers(), 'Content-Type': mime.split(';', 1)[0], 'x-upsert': 'false' },
      body: new Uint8Array(buffer),
    });
    if (!response.ok) {
      throw new InternalServerErrorException(
        `No se pudo almacenar el informe en Supabase Storage (${response.status})`,
      );
    }
    return ruta;
  }

  async leer(ruta: string): Promise<Buffer> {
    if (!this.usaSupabase || !ruta.includes('/')) {
      try {
        return await readFile(join(this.dirLocal, basename(ruta)));
      } catch {
        throw new NotFoundException('El archivo ya no está disponible en el servidor');
      }
    }

    const response = await fetch(this.rutaApi('authenticated', ruta), {
      headers: this.headers(),
    });
    if (response.status === 404) {
      throw new NotFoundException('El archivo ya no está disponible en el servidor');
    }
    if (!response.ok) {
      throw new InternalServerErrorException(
        `No se pudo descargar el informe desde Supabase Storage (${response.status})`,
      );
    }
    return Buffer.from(await response.arrayBuffer());
  }
}
