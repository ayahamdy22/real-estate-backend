import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { UserRole, UserStatus } from '@prisma/client';
import { AppError } from '../common/errors/app.error';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const email = dto.userEmail.toLowerCase().trim();

    // التأكد إن الإيميل مش مستخدم قبل كده عشان نرجع رسالة واضحة 409
    const existingUser = await this.prisma.user.findFirst({
      where: { email, deletedAt: null },
    });

    if (existingUser) {
      throw new AppError('A user with this email already exists', 409);
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    return this.prisma.$transaction(async (tx) => {
      const company = await tx.company.create({
        data: {
          name: dto.companyName.trim(),
          email: dto.companyEmail?.toLowerCase().trim(),
        },
      });

      const user = await tx.user.create({
        data: {
          name: dto.userName.trim(),
          email,
          password: hashedPassword,
          role: UserRole.OWNER,
          status: UserStatus.ACTIVE,
          companyId: company.id,
        },
      });

      const token = this.generateToken(user.id, user.companyId, user.role);

      return {
        message: 'Company registered successfully',
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
        company: { id: company.id, name: company.name },
      };
    });
  }

  async login(dto: LoginDto) {
    const email = dto.email.toLowerCase().trim();

    const user = await this.prisma.user.findFirst({
      where: {
        email,
        deletedAt: null,
      },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // منع الحسابات الموقوفة من الدخول
    if (user.status !== UserStatus.ACTIVE) {
      throw new AppError(
        'Your account is suspended. Please contact your admin.',
        403,
      );
    }

    const isMatch = await bcrypt.compare(dto.password, user.password);
    if (!isMatch) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // تحديث وقت آخر تسجيل دخول
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const token = this.generateToken(user.id, user.companyId, user.role);

    return {
      message: 'Logged in successfully',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        companyId: user.companyId,
      },
    };
  }

  private generateToken(userId: number, companyId: number, role: string) {
    return this.jwtService.sign({ sub: userId, companyId, role });
  }
}
