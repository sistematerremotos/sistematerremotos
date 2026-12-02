import { UseGuards } from "@nestjs/common";
import { RolesGuard } from "../../../common/guards/roles.guard";
import { CommunityAuthGuard } from "./common";
import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
} from "@nestjs/common";
import { IsBoolean } from "class-validator";
import { CurrentUser, User } from "./common";
import { Database } from "./database";

class ChecklistUpdateDto {
  @IsBoolean({ message: "completed debe ser verdadero o falso." })
  completed!: boolean;
}

@UseGuards(CommunityAuthGuard, RolesGuard)
@Controller("api/prevencion/comunidad/checklist")
export class ChecklistController {
  constructor(private readonly db: Database) {}
  @Get()
  async list(@User() user: CurrentUser) {
    return (
      await this.db.query(
        `SELECT i.id,i.title,i.description,i.category,COALESCE(p.completed,false) AS completed
      FROM checklist_items i LEFT JOIN checklist_progress p ON p.item_id=i.id AND p.user_id=$1
      ORDER BY i.sort_order,i.id`,
        [user.id],
      )
    ).rows;
  }
  @Patch(":id")
  async update(
    @User() user: CurrentUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: ChecklistUpdateDto,
  ) {
    const item = (
      await this.db.query(
        "SELECT id,title,description,category FROM checklist_items WHERE id=$1",
        [id],
      )
    ).rows[0];
    if (!item) throw new NotFoundException("Esa tarea no existe.");
    // La identidad proviene del token verificado; el cliente no elige user_id.
    await this.db.query(
      `INSERT INTO checklist_progress(user_id,item_id,completed) VALUES ($1,$2,$3)
      ON CONFLICT (user_id,item_id) DO UPDATE SET completed=EXCLUDED.completed,updated_at=now()`,
      [user.id, id, dto.completed],
    );
    return { ...item, completed: dto.completed };
  }
}
