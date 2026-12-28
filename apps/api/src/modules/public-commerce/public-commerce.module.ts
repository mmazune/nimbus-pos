import { Module } from '@nestjs/common';
import { MerchantCommerceController, PublicCommerceController } from './public-commerce.controller';
import { PublicCommerceService } from './public-commerce.service';
import { WriteGuardModule } from '../write-guard';

@Module({
    imports: [WriteGuardModule],
    controllers: [MerchantCommerceController, PublicCommerceController],
    providers: [PublicCommerceService],
    exports: [PublicCommerceService],
})
export class PublicCommerceModule { }
