import type { ObjectId } from "mongodb";

export type House = {
  _id: ObjectId;
  name: string;
  description: string;
  createdAt: Date;
  updatedAt: Date;
};
