import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const ALLOWED_BUCKETS = new Set(["student-photos", "school-assets", "attachments"]);
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const ASSET_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/svg+xml"]);
const ATTACHMENT_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const role = user.app_metadata?.role as string | undefined;
  if (!role || !["super_admin", "admin", "teacher", "accountant"].includes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const formData = await request.formData();
  const file = formData.get("file");
  const bucket = String(formData.get("bucket") ?? "student-photos");
  const folder = String(formData.get("folder") ?? "general").replace(/[^a-zA-Z0-9_-]/g, "");

  if (!ALLOWED_BUCKETS.has(bucket)) {
    return NextResponse.json({ error: "Invalid storage bucket." }, { status: 400 });
  }
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file uploaded." }, { status: 400 });
  }

  const maxSize = bucket === "attachments" ? 10 * 1024 * 1024 : 2 * 1024 * 1024;
  if (file.size > maxSize) {
    return NextResponse.json(
      { error: `File too large. Max size is ${bucket === "attachments" ? "10MB" : "2MB"}.` },
      { status: 400 }
    );
  }

  const allowedTypes =
    bucket === "student-photos"
      ? IMAGE_TYPES
      : bucket === "school-assets"
        ? ASSET_TYPES
        : ATTACHMENT_TYPES;

  if (!allowedTypes.has(file.type)) {
    return NextResponse.json({ error: `Unsupported file type: ${file.type}` }, { status: 400 });
  }

  const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
  const filePath = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const arrayBuffer = await file.arrayBuffer();

  const admin = createAdminClient();
  const { error: uploadError } = await admin.storage
    .from(bucket)
    .upload(filePath, Buffer.from(arrayBuffer), {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json({ error: uploadError.message }, { status: 500 });
  }

  const { data: pub } = admin.storage.from(bucket).getPublicUrl(filePath);
  return NextResponse.json({ url: pub.publicUrl, path: filePath });
}
