import mongoose, { type Document, Schema } from 'mongoose';
import { USER_ROLES, type UserRole } from '../constants/roles';

export interface UserDocument extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<UserDocument>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: USER_ROLES,
      default: 'user',
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        const { _id, __v: _version, passwordHash: _passwordHash, ...rest } = ret;
        return {
          id: String(_id),
          ...rest,
        };
      },
    },
  },
);

export const UserModel = mongoose.model<UserDocument>('User', userSchema);
