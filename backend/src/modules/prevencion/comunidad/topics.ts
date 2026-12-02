import { UseGuards } from "@nestjs/common";
import { RolesGuard } from "../../../common/guards/roles.guard";
import { CommunityAuthGuard } from "./common";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from "@nestjs/common";
import { Transform } from "class-transformer";
import {
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  IsNumberString,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";
import { CurrentUser, Public, Roles, User } from "./common";
import { Database } from "./database";

const trim = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.trim() : value;
export class TopicQueryDto {
  @Transform(({ value }) => value || undefined)
  @IsOptional()
  @IsNumberString()
  @Matches(/^[1-9][0-9]*$/)
  zoneId?: string;
  @Transform(trim) @IsOptional() @IsString() @MaxLength(160) search?: string;
}
class CreateTopicDto {
  @Transform(trim) @IsString() @MinLength(5) @MaxLength(160) title!: string;
  @Transform(trim) @IsString() @MinLength(10) @MaxLength(5000) body!: string;
  @IsIn(["Dudas", "Propuestas", "Experiencias"]) category!: string;
  @IsNumberString() @Matches(/^[1-9][0-9]*$/) zoneId!: string;
}
class CreateCommentDto {
  @Transform(trim) @IsString() @MinLength(1) @MaxLength(3000) body!: string;
}
const topicColumns = `t.id,t.title,t.body,t.category,t.zone_id AS "zoneId",z.name AS "zoneName",t.author_id AS "authorId",u.name AS "authorName",t.created_at AS "createdAt",
  (SELECT count(*)::int FROM comments c WHERE c.topic_id=t.id) AS "commentsCount"`;
const topicJoins =
  "FROM topics t JOIN zones z ON z.id=t.zone_id JOIN users u ON u.id=t.author_id";

@UseGuards(CommunityAuthGuard, RolesGuard)
@Controller("api/prevencion/comunidad/topics")
export class TopicsController {
  constructor(private readonly db: Database) {}
  @Public()
  @Get()
  async list(@Query() query: TopicQueryDto) {
    // Los valores del buscador nunca se concatenan al SQL.
    return (
      await this.db.query(
        `SELECT ${topicColumns} ${topicJoins}
      WHERE ($1::integer IS NULL OR t.zone_id=$1) AND ($2::text IS NULL OR t.title ILIKE '%' || $2 || '%' OR t.body ILIKE '%' || $2 || '%')
      ORDER BY t.created_at DESC LIMIT 100`,
        [query.zoneId ?? null, query.search || null],
      )
    ).rows;
  }
  @Public()
  @Get(":id")
  async detail(@Param("id", ParseUUIDPipe) id: string) {
    const topic = (
      await this.db.query(
        `SELECT ${topicColumns} ${topicJoins} WHERE t.id=$1`,
        [id],
      )
    ).rows[0];
    if (!topic) throw new NotFoundException("Ese tema no existe.");
    const comments = (
      await this.db.query(
        `SELECT c.id,c.body,c.author_id AS "authorId",u.name AS "authorName",c.created_at AS "createdAt"
      FROM comments c JOIN users u ON u.id=c.author_id WHERE c.topic_id=$1 ORDER BY c.created_at ASC LIMIT 500`,
        [id],
      )
    ).rows;
    return { ...topic, comments };
  }
  @Post()
  async create(@User() user: CurrentUser, @Body() dto: CreateTopicDto) {
    const result = await this.db.query(
      "INSERT INTO topics(author_id,zone_id,title,body,category) VALUES ($1,$2,$3,$4,$5) RETURNING id",
      [user.id, dto.zoneId, dto.title, dto.body, dto.category],
    );
    return this.detail(result.rows[0].id);
  }
  @Post(":id/comments")
  async comment(
    @User() user: CurrentUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: CreateCommentDto,
  ) {
    if (
      !(await this.db.query("SELECT 1 FROM topics WHERE id=$1", [id])).rowCount
    )
      throw new NotFoundException("Ese tema no existe.");
    const result = await this.db.query(
      `INSERT INTO comments(topic_id,author_id,body) VALUES ($1,$2,$3)
      RETURNING id,body,author_id AS "authorId",created_at AS "createdAt"`,
      [id, user.id, dto.body],
    );
    return { ...result.rows[0], authorName: user.name };
  }
  @Delete(":id")
  @Roles("ADMIN")
  @HttpCode(204)
  async remove(@Param("id", ParseUUIDPipe) id: string) {
    // La base elimina en cascada los comentarios de un tema moderado.
    if (!(await this.db.query("DELETE FROM topics WHERE id=$1", [id])).rowCount)
      throw new NotFoundException("Ese tema no existe.");
  }
}
