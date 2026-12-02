import { Entity, PrimaryGeneratedColumn, PrimaryColumn, Column } from "typeorm";
// El esquema se instala con database/15-prevencion-comunidad.sql; synchronize sigue en false.
@Entity({ schema: "prevencion_comunidad", name: "checklist_items" })
export class ChecklistItemEntity {
  @PrimaryGeneratedColumn("uuid") id: string;
  @Column() title: string;
  @Column() description: string;
  @Column() category: string;
  @Column() sort_order: number;
}
@Entity({ schema: "prevencion_comunidad", name: "checklist_progress" })
export class ChecklistProgressEntity {
  @PrimaryColumn("integer") user_id: number;
  @PrimaryColumn("uuid") item_id: string;
  @Column() completed: boolean;
  @Column("timestamptz") updated_at: Date;
}
@Entity({ schema: "prevencion_comunidad", name: "topics" })
export class TopicEntity {
  @PrimaryGeneratedColumn("uuid") id: string;
  @Column() author_id: number;
  @Column() zone_id: number;
  @Column() title: string;
  @Column() body: string;
  @Column() category: string;
  @Column("timestamptz") created_at: Date;
}
@Entity({ schema: "prevencion_comunidad", name: "comments" })
export class CommentEntity {
  @PrimaryGeneratedColumn("uuid") id: string;
  @Column("uuid") topic_id: string;
  @Column() author_id: number;
  @Column() body: string;
  @Column("timestamptz") created_at: Date;
}
@Entity({ schema: "prevencion_comunidad", name: "activities" })
export class ActivityEntity {
  @PrimaryGeneratedColumn("uuid") id: string;
  @Column() author_id: number;
  @Column() zone_id: number;
  @Column() title: string;
  @Column() description: string;
  @Column() location: string;
  @Column("timestamptz") starts_at: Date;
  @Column("timestamptz") ends_at: Date;
  @Column() type: string;
  @Column() capacity: number;
  @Column() status: string;
  @Column("timestamptz") created_at: Date;
}
@Entity({ schema: "prevencion_comunidad", name: "registrations" })
export class RegistrationEntity {
  @PrimaryGeneratedColumn("uuid") id: string;
  @Column("uuid") activity_id: string;
  @Column() user_id: number;
  @Column() status: string;
  @Column("timestamptz") registered_at: Date;
  @Column("timestamptz") updated_at: Date;
}
