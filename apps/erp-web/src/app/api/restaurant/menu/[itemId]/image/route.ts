import { ApiProblem, apiError, requireRole, withRequestTenant } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

function matchesType(bytes: Uint8Array, contentType: string): boolean {
  if (contentType === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (contentType === "image/png") return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  return contentType === "image/webp" && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
}

export async function GET(_request: Request, context: { params: Promise<{ itemId: string }> }) {
  try {
    const { itemId } = await context.params;
    if (!uuidPattern.test(itemId)) throw new ApiProblem(400, "The menu item reference is invalid.");
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "waiter", "cashier", "cook", "bar_staff", "staff"]);
      const { rows } = await client.query<{ content_type: string; image_data: Buffer; uploaded_at: Date }>(
        `SELECT image.content_type, image.image_data, image.uploaded_at
           FROM erp.restaurant_menu_images image
           JOIN erp.catalog_items item ON item.organization_id = image.organization_id AND item.id = image.catalog_item_id
          WHERE image.organization_id = $1 AND image.catalog_item_id = $2
            AND item.item_type = 'menu_item' AND item.is_available
            AND (item.branch_id IS NULL OR item.branch_id = $3)
            AND (image.branch_id IS NULL OR image.branch_id = $3)`,
        [tenant.identity.organizationId, itemId, tenant.identity.branchId],
      );
      const image = rows[0];
      if (!image) throw new ApiProblem(404, "This menu item has no photo.");
      return new Response(new Uint8Array(image.image_data), {
        headers: {
          "content-type": image.content_type,
          "cache-control": "private, max-age=300",
          etag: `W/\"${image.uploaded_at.getTime()}\"`,
          "x-content-type-options": "nosniff",
        },
      });
    });
  } catch (error) {
    return apiError(error, "The menu photo could not be loaded.");
  }
}

export async function PUT(request: Request, context: { params: Promise<{ itemId: string }> }) {
  try {
    const { itemId } = await context.params;
    if (!uuidPattern.test(itemId)) throw new ApiProblem(400, "The menu item reference is invalid.");
    const form = await request.formData();
    const file = form.get("image");
    if (!(file instanceof File)) throw new ApiProblem(400, "Choose a menu photo to upload.");
    if (!allowedTypes.has(file.type) || file.size < 1 || file.size > 5 * 1024 * 1024) throw new ApiProblem(400, "Use a JPEG, PNG, or WebP photo up to 5 MB.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!matchesType(bytes, file.type)) throw new ApiProblem(400, "The uploaded file does not match its image format.");

    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "cook", "bar_staff"]);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose a branch before uploading a menu photo.");
      const item = await client.query<{ id: string; branch_id: string | null }>(
        `SELECT id, branch_id FROM erp.catalog_items
          WHERE organization_id = $1 AND id = $2 AND item_type = 'menu_item'
            AND is_available AND (branch_id IS NULL OR branch_id = $3)
          FOR SHARE`,
        [tenant.identity.organizationId, itemId, tenant.identity.branchId],
      );
      if (!item.rows[0]) throw new ApiProblem(404, "The menu item is not available in this branch.");
      await client.query(
        `INSERT INTO erp.restaurant_menu_images (organization_id, branch_id, catalog_item_id, content_type, image_data, uploaded_by)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (organization_id, catalog_item_id) DO UPDATE
           SET branch_id = EXCLUDED.branch_id, content_type = EXCLUDED.content_type,
               image_data = EXCLUDED.image_data, uploaded_by = EXCLUDED.uploaded_by, uploaded_at = now()`,
        [tenant.identity.organizationId, item.rows[0].branch_id, itemId, file.type, Buffer.from(bytes), tenant.identity.userId],
      );
      await client.query(
        `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id)
         VALUES ($1,$2,$3,'photo_uploaded','restaurant_menu_item',$4)`,
        [tenant.identity.organizationId, tenant.identity.branchId, tenant.identity.userId, itemId],
      );
      return Response.json({ itemId, uploaded: true });
    });
  } catch (error) {
    return apiError(error, "The menu photo could not be uploaded.");
  }
}
