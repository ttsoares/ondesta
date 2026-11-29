import type { ObjectId } from "mongodb";

export type House = {
  _id: ObjectId;
  name: string;
  description: string;
  createdAt: Date;
  updatedAt: Date;
};

export type ItemStatus = "draft" | "published" | "removed";

export type Item = {
  _id: ObjectId;
  houseId: ObjectId;
  description: string;
  price: number; // whole reais
  photos: string[]; // file names in PHOTOS_DIR
  status: ItemStatus;
  createdAt: Date;
  updatedAt: Date;
  publishedAt: Date | null;
};
