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
  category?: string | null; // v1.1, see lib/categories.ts; missing on items captured before v1.1
  categoryBy?: "ai" | "owner" | null;
};
