import type { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { User, Project } from '../models/index.js';
import { env } from '../utils/env.js';
import { HttpError } from '../utils/http.js';
import { body } from '../middleware/index.js';
import * as v from '../validators/index.js';
import { deleteProjectData, log } from '../services/project.js';

const publicUser = (u: any) => ({ id: String(u._id), name: u.name, email: u.email, company: u.company, jobTitle: u.jobTitle, createdAt: u.createdAt });
const sign = (u: any) => jwt.sign({ sub: String(u._id), v: u.tokenVersion }, env.jwtSecret, { expiresIn: env.jwtExpiresIn } as SignOptions);
const DUMMY = bcrypt.hashSync('timing-equaliser', 12);

export async function register(req: Request, res: Response) {
  const d = body(v.register, req.body);
  if (await User.exists({ email: d.email.toLowerCase() })) throw new HttpError(409, 'An account with this email already exists');
  const user = await User.create({ name: d.name, email: d.email, passwordHash: await bcrypt.hash(d.password, 12) });
  await log(String(user._id), null, 'Created account');
  res.status(201).json({ token: sign(user), user: publicUser(user) });
}
export async function login(req: Request, res: Response) {
  const d = body(v.login, req.body);
  const user = await User.findOne({ email: d.email.toLowerCase() }).select('+passwordHash');
  const ok = await bcrypt.compare(d.password, user?.passwordHash ?? DUMMY);
  if (!user || !ok) throw new HttpError(401, 'Incorrect email or password');
  res.json({ token: sign(user), user: publicUser(user) });
}
export async function me(req: Request, res: Response) {
  res.json({ user: publicUser(await User.findById(req.userId)) });
}
export async function logout(req: Request, res: Response) {
  await User.updateOne({ _id: req.userId }, { $inc: { tokenVersion: 1 } });
  res.json({ ok: true });
}
export async function updateProfile(req: Request, res: Response) {
  const user = await User.findByIdAndUpdate(req.userId, body(v.profile, req.body), { returnDocument: 'after', runValidators: true });
  res.json({ user: publicUser(user) });
}
async function checkPassword(userId: string, password: string) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) throw new HttpError(400, 'Current password is incorrect');
  return user;
}
export async function changePassword(req: Request, res: Response) {
  const d = body(v.changePassword, req.body);
  const user = await checkPassword(req.userId, d.currentPassword);
  user.passwordHash = await bcrypt.hash(d.newPassword, 12);
  user.tokenVersion += 1;
  await user.save();
  res.json({ token: sign(user) });
}
export async function deleteAccount(req: Request, res: Response) {
  await checkPassword(req.userId, body(v.deleteAccount, req.body).password);
  await Promise.all([Project.deleteMany({ owner: req.userId }), deleteProjectData({ owner: req.userId })]);
  await User.deleteOne({ _id: req.userId });
  res.json({ ok: true });
}
