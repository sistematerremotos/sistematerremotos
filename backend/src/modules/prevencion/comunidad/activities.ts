import { UseGuards } from "@nestjs/common";
import { RolesGuard } from "../../../common/guards/roles.guard";
import { CommunityAuthGuard } from "./common";
import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  Injectable,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { Transform, Type } from "class-transformer";
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  IsNumberString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";
import { CurrentUser, Public, Roles, User } from "./common";
import { Database } from "./database";
import { TopicQueryDto } from "./topics";

const trim = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.trim() : value;
const activityTypes = ["TALLER", "SIMULACRO", "VOLUNTARIADO"];
const activityStatuses = ["OPEN", "CLOSED", "CANCELLED"];

export class ActivityQueryDto extends TopicQueryDto {
  @Transform(({ value }) => value || undefined)
  @IsOptional()
  @IsIn(activityTypes)
  type?: string;
}
class CreateActivityDto {
  @Transform(trim) @IsString() @MinLength(5) @MaxLength(160) title!: string;
  @Transform(trim)
  @IsString()
  @MinLength(10)
  @MaxLength(5000)
  description!: string;
  @IsNumberString() @Matches(/^[1-9][0-9]*$/) zoneId!: string;
  @Transform(trim) @IsString() @MinLength(3) @MaxLength(240) location!: string;
  @IsISO8601({ strict: true }) startsAt!: string;
  @IsISO8601({ strict: true }) endsAt!: string;
  @IsIn(activityTypes) type!: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(10000) capacity!: number;
  @IsOptional() @IsIn(activityStatuses) status?: string;
}
class UpdateActivityDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(5)
  @MaxLength(160)
  title?: string;
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(10)
  @MaxLength(5000)
  description?: string;
  @IsOptional() @IsNumberString() @Matches(/^[1-9][0-9]*$/) zoneId?: string;
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(3)
  @MaxLength(240)
  location?: string;
  @IsOptional() @IsISO8601({ strict: true }) startsAt?: string;
  @IsOptional() @IsISO8601({ strict: true }) endsAt?: string;
  @IsOptional() @IsIn(activityTypes) type?: string;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000)
  capacity?: number;
  @IsOptional() @IsIn(activityStatuses) status?: string;
}
class AttendanceDto {
  @IsIn(["ATTENDED", "REGISTERED"]) status!: "ATTENDED" | "REGISTERED";
}

const activityColumns = `a.id,a.title,a.description,a.zone_id AS "zoneId",z.name AS "zoneName",a.location,
  a.starts_at AS "startsAt",a.ends_at AS "endsAt",a.type,a.capacity,a.status,a.created_at AS "createdAt",
  (SELECT count(*)::int FROM registrations r WHERE r.activity_id=a.id AND r.status<>'CANCELLED') AS "enrolledCount"`;
const activityJoins = "FROM activities a JOIN zones z ON z.id=a.zone_id";
const registrationColumns = `r.id,r.activity_id AS "activityId",r.user_id AS "userId",u.name AS "userName",u.email AS "userEmail",r.status,r.registered_at AS "registeredAt",
  json_build_object('id',a.id,'title',a.title,'description',a.description,'zoneId',a.zone_id,'zoneName',z.name,'location',a.location,
    'startsAt',a.starts_at,'endsAt',a.ends_at,'type',a.type,'capacity',a.capacity,'status',a.status,'createdAt',a.created_at,
    'enrolledCount',(SELECT count(*)::int FROM registrations ar WHERE ar.activity_id=a.id AND ar.status<>'CANCELLED')) AS activity`;
const registrationJoins =
  "FROM registrations r JOIN users u ON u.id=r.user_id JOIN activities a ON a.id=r.activity_id JOIN zones z ON z.id=a.zone_id";

function validateTimeline(
  start: string | Date,
  end: string | Date,
  mustBeFuture: boolean,
) {
  // Exigir zona horaria en entradas HTTP evita que una fecha se interprete
  // con la zona del servidor. La web envÃ­a ISO UTC y muestra hora de Bolivia.
  for (const value of [start, end]) {
    if (typeof value === "string" && !/(Z|[+-]\d{2}:\d{2})$/i.test(value)) {
      throw new BadRequestException(
        "Las fechas deben incluir su zona horaria (ISO 8601).",
      );
    }
  }
  const startTime = new Date(start).getTime();
  const endTime = new Date(end).getTime();
  if (
    !Number.isFinite(startTime) ||
    !Number.isFinite(endTime) ||
    endTime <= startTime
  )
    throw new BadRequestException(
      "La hora de finalizaciÃ³n debe ser posterior al inicio.",
    );
  if (mustBeFuture && startTime <= Date.now())
    throw new BadRequestException(
      "La actividad debe comenzar en una fecha futura.",
    );
}

@Injectable()
export class ActivitiesService {
  constructor(private readonly db: Database) {}

  async list(query: ActivityQueryDto) {
    return (
      await this.db.query(
        `SELECT ${activityColumns} ${activityJoins}
      WHERE ($1::integer IS NULL OR a.zone_id=$1) AND ($2::text IS NULL OR a.type=$2)
        AND ($3::text IS NULL OR a.title ILIKE '%' || $3 || '%' OR a.description ILIKE '%' || $3 || '%')
      -- Priorizar convocatorias prÃ³ximas antes del lÃ­mite: un historial largo
      -- no debe desplazar de la cartelera todas las actividades disponibles.
      ORDER BY (a.status='OPEN' AND a.starts_at>now()) DESC,
        (a.starts_at>now()) DESC,
        CASE WHEN a.starts_at>now() THEN a.starts_at END ASC,
        a.starts_at DESC LIMIT 200`,
        [query.zoneId ?? null, query.type ?? null, query.search || null],
      )
    ).rows;
  }

  async detail(id: string) {
    const activity = (
      await this.db.query(
        `SELECT ${activityColumns} ${activityJoins} WHERE a.id=$1`,
        [id],
      )
    ).rows[0];
    if (!activity) throw new NotFoundException("Esa actividad no existe.");
    return activity;
  }

  async create(user: CurrentUser, dto: CreateActivityDto) {
    validateTimeline(dto.startsAt, dto.endsAt, true);
    const result = await this.db.query(
      `INSERT INTO activities(author_id,zone_id,title,description,location,starts_at,ends_at,type,capacity,status)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
      [
        user.id,
        dto.zoneId,
        dto.title,
        dto.description,
        dto.location,
        dto.startsAt,
        dto.endsAt,
        dto.type,
        dto.capacity,
        dto.status ?? "OPEN",
      ],
    );
    return this.detail(result.rows[0].id);
  }

  async update(id: string, dto: UpdateActivityDto) {
    await this.db.transaction(async (client) => {
      // Misma fila bloqueada que al inscribirse: no se puede bajar el cupo
      // mientras otra peticiÃ³n ocupa un lugar.
      const activity = (
        await client.query("SELECT * FROM activities WHERE id=$1 FOR UPDATE", [
          id,
        ])
      ).rows[0];
      if (!activity) throw new NotFoundException("Esa actividad no existe.");
      validateTimeline(
        dto.startsAt ?? activity.starts_at,
        dto.endsAt ?? activity.ends_at,
        Boolean(dto.startsAt),
      );
      const enrolled = Number(
        (
          await client.query(
            "SELECT count(*) FROM registrations WHERE activity_id=$1 AND status<>'CANCELLED'",
            [id],
          )
        ).rows[0].count,
      );
      if (
        dto.capacity !== undefined &&
        dto.capacity !== null &&
        dto.capacity < enrolled
      )
        throw new ConflictException(
          "El cupo no puede ser menor a la cantidad de personas inscritas.",
        );
      await client.query(
        `UPDATE activities SET title=COALESCE($2,title),description=COALESCE($3,description),zone_id=COALESCE($4,zone_id),
        location=COALESCE($5,location),starts_at=COALESCE($6,starts_at),ends_at=COALESCE($7,ends_at),type=COALESCE($8,type),
        capacity=COALESCE($9,capacity),status=COALESCE($10,status) WHERE id=$1`,
        [
          id,
          dto.title ?? null,
          dto.description ?? null,
          dto.zoneId ?? null,
          dto.location ?? null,
          dto.startsAt ?? null,
          dto.endsAt ?? null,
          dto.type ?? null,
          dto.capacity ?? null,
          dto.status ?? null,
        ],
      );
    });
    return this.detail(id);
  }

  private async registration(id: string) {
    const record = (
      await this.db.query(
        `SELECT ${registrationColumns} ${registrationJoins} WHERE r.id=$1`,
        [id],
      )
    ).rows[0];
    if (!record) throw new NotFoundException("Esa inscripciÃ³n no existe.");
    return record;
  }

  async join(activityId: string, user: CurrentUser) {
    const registrationId = await this.db.transaction(async (client) => {
      // Este bloqueo serializa las inscripciones para esta actividad.
      // Consultar el cupo sin bloqueo permitirÃ­a sobrepasarlo con concurrencia.
      const activity = (
        await client.query("SELECT * FROM activities WHERE id=$1 FOR UPDATE", [
          activityId,
        ])
      ).rows[0];
      if (!activity) throw new NotFoundException("Esa actividad no existe.");
      if (activity.status !== "OPEN")
        throw new ConflictException("La actividad no admite inscripciones.");
      if (new Date(activity.starts_at).getTime() <= Date.now())
        throw new ConflictException("La actividad ya comenzÃ³.");
      const existing = (
        await client.query(
          "SELECT id,status FROM registrations WHERE activity_id=$1 AND user_id=$2",
          [activityId, user.id],
        )
      ).rows[0];
      if (existing && existing.status !== "CANCELLED")
        throw new ConflictException("Ya estÃ¡s inscrito en esta actividad.");
      const enrolled = Number(
        (
          await client.query(
            "SELECT count(*) FROM registrations WHERE activity_id=$1 AND status<>'CANCELLED'",
            [activityId],
          )
        ).rows[0].count,
      );
      if (enrolled >= activity.capacity)
        throw new ConflictException("Ya no quedan cupos disponibles.");
      if (existing) {
        await client.query(
          "UPDATE registrations SET status='REGISTERED',registered_at=now(),updated_at=now() WHERE id=$1",
          [existing.id],
        );
        return existing.id as string;
      }
      return (
        await client.query(
          "INSERT INTO registrations(activity_id,user_id) VALUES ($1,$2) RETURNING id",
          [activityId, user.id],
        )
      ).rows[0].id as string;
    });
    return this.registration(registrationId);
  }

  async cancel(activityId: string, user: CurrentUser) {
    const registrationId = await this.db.transaction(async (client) => {
      const activity = (
        await client.query(
          "SELECT starts_at,status FROM activities WHERE id=$1 FOR UPDATE",
          [activityId],
        )
      ).rows[0];
      if (!activity) throw new NotFoundException("Esa actividad no existe.");
      const existing = (
        await client.query(
          "SELECT id,status FROM registrations WHERE activity_id=$1 AND user_id=$2",
          [activityId, user.id],
        )
      ).rows[0];
      if (!existing)
        throw new NotFoundException(
          "No tienes una inscripciÃ³n en esta actividad.",
        );
      if (existing.status === "CANCELLED") return existing.id as string;
      if (existing.status === "ATTENDED")
        throw new ConflictException(
          "La asistencia ya fue registrada y no puede cancelarse.",
        );
      if (
        activity.status !== "CANCELLED" &&
        new Date(activity.starts_at).getTime() <= Date.now()
      )
        throw new ConflictException(
          "La actividad ya comenzÃ³; consulta al organizador.",
        );
      // Se conserva el registro para el historial y se libera el cupo.
      await client.query(
        "UPDATE registrations SET status='CANCELLED',updated_at=now() WHERE id=$1",
        [existing.id],
      );
      return existing.id as string;
    });
    return this.registration(registrationId);
  }

  async mine(user: CurrentUser) {
    return (
      await this.db.query(
        `SELECT ${registrationColumns} ${registrationJoins} WHERE r.user_id=$1 ORDER BY r.registered_at DESC`,
        [user.id],
      )
    ).rows;
  }

  async roster(activityId: string) {
    await this.detail(activityId);
    // Incluye canceladas para conservar el historial; solo ADMIN usa esta ruta.
    return (
      await this.db.query(
        `SELECT ${registrationColumns} ${registrationJoins} WHERE r.activity_id=$1 ORDER BY r.registered_at ASC`,
        [activityId],
      )
    ).rows;
  }

  async attendance(id: string, dto: AttendanceDto) {
    await this.db.transaction(async (client) => {
      const existing = (
        await client.query(
          "SELECT activity_id FROM registrations WHERE id=$1",
          [id],
        )
      ).rows[0];
      if (!existing) throw new NotFoundException("Esa inscripciÃ³n no existe.");
      await client.query("SELECT id FROM activities WHERE id=$1 FOR UPDATE", [
        existing.activity_id,
      ]);
      const current = (
        await client.query("SELECT status FROM registrations WHERE id=$1", [id])
      ).rows[0];
      if (current.status === "CANCELLED")
        throw new ConflictException(
          "No se puede registrar asistencia de una inscripciÃ³n cancelada.",
        );
      // Esta marca la confirma el organizador; no se confunde inscribirse con asistir.
      await client.query(
        "UPDATE registrations SET status=$2,updated_at=now() WHERE id=$1",
        [id, dto.status],
      );
    });
    return this.registration(id);
  }
}

@UseGuards(CommunityAuthGuard, RolesGuard)
@Controller("api/prevencion/comunidad/activities")
export class ActivitiesController {
  constructor(private readonly service: ActivitiesService) {}
  @Public() @Get() list(@Query() query: ActivityQueryDto) {
    return this.service.list(query);
  }
  @Public() @Get(":id") detail(@Param("id", ParseUUIDPipe) id: string) {
    return this.service.detail(id);
  }
  @Post() @Roles("ADMIN") create(
    @User() user: CurrentUser,
    @Body() dto: CreateActivityDto,
  ) {
    return this.service.create(user, dto);
  }
  @Patch(":id") @Roles("ADMIN") update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateActivityDto,
  ) {
    return this.service.update(id, dto);
  }
  @Post(":id/registrations") join(
    @User() user: CurrentUser,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.service.join(id, user);
  }
  @Delete(":id/registrations") cancel(
    @User() user: CurrentUser,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.service.cancel(id, user);
  }
  @Get(":id/registrations") @Roles("ADMIN") roster(
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.service.roster(id);
  }
}

@UseGuards(CommunityAuthGuard, RolesGuard)
@Controller("api/prevencion/comunidad/registrations")
export class RegistrationsController {
  constructor(private readonly service: ActivitiesService) {}
  @Get("me") mine(@User() user: CurrentUser) {
    return this.service.mine(user);
  }
  @Patch(":id") @Roles("ADMIN") attendance(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: AttendanceDto,
  ) {
    return this.service.attendance(id, dto);
  }
}
