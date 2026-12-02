import { Module, Controller, Get } from "@nestjs/common";
import { Database } from "./database";
import { CommunityAuthGuard } from "./common";
import { RolesGuard } from "../../../common/guards/roles.guard";
import { ChecklistController } from "./checklist";
import { TopicsController } from "./topics";
import {
  ActivitiesController,
  ActivitiesService,
  RegistrationsController,
} from "./activities";
@Controller("api/prevencion/comunidad")
class CatalogController {
  constructor(private readonly db: Database) {}
  @Get("zones") async zones() {
    return (await this.db.query("SELECT id,name FROM zones ORDER BY name"))
      .rows;
  }
}
@Module({
  controllers: [
    CatalogController,
    ChecklistController,
    TopicsController,
    ActivitiesController,
    RegistrationsController,
  ],
  providers: [Database, CommunityAuthGuard, RolesGuard, ActivitiesService],
})
export class ComunidadModule {}
