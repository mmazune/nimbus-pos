import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  /**
   * T15 phase 3: 200 only when the database answers. With the database down the same body comes
   * back as 503, so a load balancer, Docker's HEALTHCHECK and the deploy script all see it.
   */
  @Get('health')
  async getHealth() {
    const h = await this.appService.getHealth();
    if (h.status !== 'ok') throw new ServiceUnavailableException(h);
    return h;
  }
}
