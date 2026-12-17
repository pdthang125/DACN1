import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { authorizeApi } from "@/lib/authz";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const denied = await authorizeApi("ADMIN");
  if (denied) return denied;

  const form = await request.formData().catch(() => null);
  const file = form?.get("image");
  if (!(file instanceof File) || file.size === 0 || file.size > 5 * 1024 * 1024) {
    return Response.json({ error: "Vui lòng chọn ảnh tối đa 5 MB." }, { status: 400 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  let extension: string;
  if (file.type === "image/jpeg" && bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) {
    extension = "jpg";
  } else if (file.type === "image/png" && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    extension = "png";
  } else if (file.type === "image/webp" && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") {
    extension = "webp";
  } else {
    return Response.json({ error: "Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP." }, { status: 400 });
  }

  try {
    const directory = path.join(process.cwd(), "public", "uploads", "doctors");
    const filename = `${randomUUID()}.${extension}`;
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, filename), bytes, { flag: "wx" });
    return Response.json({ imageUrl: `/uploads/doctors/${filename}` });
  } catch (error) {
    console.error("Doctor image upload failed", error);
    return Response.json({ error: "Không thể tải ảnh lên. Vui lòng thử lại." }, { status: 500 });
  }
}
