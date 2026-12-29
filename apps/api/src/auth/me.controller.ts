import { Controller, Get, SerializeOptions } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { type Me, meSchema } from '@smartdine/contracts';
import { Access, CurrentUser, type SessionUser } from './access.js';
import { MeService } from './me.service.js';

@ApiTags('me')
@Controller('me')
export class MeController {
  constructor(private readonly me: MeService) {}

  @Get()
  @Access('visitor')
  @ApiOperation({ summary: 'Who is signed in, and how one can sign in' })
  @ApiOkResponse({ standardSchema: meSchema })
  @SerializeOptions({ schema: meSchema })
  getMe(@CurrentUser() user: SessionUser | null): Promise<Me> {
    return this.me.describe(user);
  }
}
