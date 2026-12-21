import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { updateProfileSchema, type UpdateProfileInput } from '@penny/shared';
import { CurrentUser, Public, type AuthUser } from '../common/decorators';
import { ApiZodBody, ZodPipe } from '../common/zod';
import { UsersService } from './users.service';

@ApiTags('users')
@ApiBearerAuth()
@Controller()
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('users/me')
  me(@CurrentUser() user: AuthUser) {
    return this.users.me(user.id);
  }

  @Patch('users/me')
  @ApiZodBody(updateProfileSchema)
  update(@CurrentUser() user: AuthUser, @Body(new ZodPipe(updateProfileSchema)) body: UpdateProfileInput) {
    return this.users.update(user.id, body);
  }

  @Public()
  @Get('categories')
  categories() {
    return this.users.categories();
  }

  @Public()
  @Get('creators/:username')
  creator(@Param('username') username: string, @CurrentUser() viewer?: AuthUser) {
    return this.users.creatorProfile(username, viewer?.id);
  }
}
