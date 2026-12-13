import type { Request, Response } from 'express';
import type { AuthService } from '../services/auth.service';
import type { LoginBody, RegisterBody } from '../validators/auth.validator';

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  register = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.register(req.body as RegisterBody);
    res.status(201).json(result);
  };

  login = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.login(req.body as LoginBody);
    res.status(200).json(result);
  };
}
