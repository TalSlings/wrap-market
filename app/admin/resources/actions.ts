"use server";

import { revalidatePath } from "next/cache";
import { resourceActor, resourceDb, resourceEducatorRows, resourceId, resourceUrl } from "@/lib/community-resources";

function refreshResources() {
  revalidatePath("/admin");
  revalidatePath("/admin/resources");
  revalidatePath("/admin/updates");
  revalidatePath("/whatsapp");
  revalidatePath("/second-hand");
  revalidatePath("/educators/[id]", "page");
}

export async function saveResource(form: FormData) {
  const actor = await resourceActor();
  if (!actor) throw new Error("Resource editor access required");
  const db = resourceDb();
  const id = String(form.get("id") || "");
  const kind = form.get("kind");
  const title = String(form.get("title") || "").trim();
  const description = String(form.get("description") || "").trim();
  const network = String(form.get("network") || "").trim();
  const position = String(form.get("networkPosition") || "").trim();
  if (position && !/^[1-9]\d{0,3}$/.test(position)) return "המיקום ברשת צריך להיות מספר שלם בין 1 ל־9999.";
  const destination = resourceUrl(String(form.get("destination") || "").trim());
  if ((kind !== "whatsapp" && kind !== "second-hand") || !title || title.length > 120 ||
    description.length > 2500 || network.length > 100 || !destination ||
    (kind === "whatsapp" && (destination.hostname !== "chat.whatsapp.com" || destination.pathname.length < 2)) ||
    /chat\.whatsapp\.com/i.test(`${title} ${description} ${network}`)) {
    return "בדקי את השם ואת הקישורים. לקבוצת וואטסאפ יש להזין קישור הזמנה תקין, בשדה הקישור בלבד.";
  }

  const existing = id && resourceId.test(id)
    ? (await db.from("community_resources").select("*").eq("id", id).maybeSingle()).data : null;
  if (id && (!existing || existing.deleted_at || existing.kind !== kind)) return "המשאב אינו זמין.";
  const manages = !existing || actor.manager || existing.editor_ids.includes(actor.id);
  if (existing && !manages && !existing.community) return "אין לך הרשאת עריכה למשאב הזה.";

  const editorIds = [...new Set(form.getAll("editors").map(String))];
  const displayProfileIds = [...new Set(form.getAll("displayProfiles").map(String))];
  if (manages) {
    if ([...editorIds, ...displayProfileIds].some((id) => !resourceId.test(id))) return "יש לבחור מדריכות מהרשימה.";
    const [accounts, profiles] = await Promise.all([
      db.rpc("resource_educator_accounts"),
      displayProfileIds.length ? db.from("educator_profiles").select("id")
        .eq("published", true).in("status", ["active", "paused"]).in("id", displayProfileIds) : null,
    ]);
    const eligible = new Set((accounts.data ?? []).map((account: { owner_id: string }) => account.owner_id));
    if (!existing && form.get("defaultEditor") === "on" && eligible.has(actor.id)) editorIds.push(actor.id);
    if (!editorIds.length && !actor.manager && !(kind === "second-hand" && form.get("community") === "on")) {
      return "יש להשאיר לפחות מדריכה אחת עם הרשאת עריכה.";
    }
    if (accounts.error || editorIds.some((id) => !eligible.has(id)) ||
      (profiles && (profiles.error || profiles.data?.length !== displayProfileIds.length))) {
      return "יש לבחור עורכות וכרטיסים מתוך הרשימה.";
    }
  }
  const upload = form.get("imageFile");
  let imageUrl = existing?.image_url ?? null;
  if (upload instanceof File && upload.size) {
    if (upload.type !== "image/jpeg" || upload.size > 750_000) return "לא הצלחנו לקרוא את התמונה.";
    const bytes = new Uint8Array(await upload.arrayBuffer());
    if (bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255) return "לא הצלחנו לקרוא את התמונה.";
    const storage = db.storage.from("profile-images");
    const path = `${actor.id}/resource-${crypto.randomUUID()}.jpg`;
    const { error } = await storage.upload(path, upload, { contentType: "image/jpeg", upsert: false });
    if (error) return "לא הצלחנו להעלות את התמונה.";
    imageUrl = storage.getPublicUrl(path).data.publicUrl;
  }
  const fields = {
    title, description, destination: destination.href, image_url: imageUrl,
    network: network || null,
    network_position: network && position ? Number(position) : null,
    editor_id: actor.id, pending: true, updated_at: new Date().toISOString(),
    ...(manages ? {
      editor_ids: editorIds,
      community: kind === "second-hand" && form.get("community") === "on",
      display_profile_ids: displayProfileIds,
    } : {}),
  };
  if (existing) {
    const version = Number(form.get("version"));
    const { data, error } = await db.from("community_resources").update({ ...fields, version: version + 1 })
      .eq("id", id).eq("version", version).select("id").maybeSingle();
    if (error || !data) return "השמירה לא הצליחה. אם מישהי ערכה את המשאב בינתיים, רענני את העמוד.";
  } else {
    const { error } = await db.from("community_resources").insert({ ...fields, kind, owner_id: actor.id, created_by: actor.id });
    if (error) return "לא הצלחנו להוסיף את המשאב.";
  }
  refreshResources();
  return null;
}

export async function changeResourceStatus(form: FormData) {
  const actor = await resourceActor();
  const id = String(form.get("id") || "");
  const action = form.get("action");
  const version = Number(form.get("version"));
  if (!actor || !resourceId.test(id) || !Number.isSafeInteger(version) || version < 1 ||
    !["approve", "pause", "show", "delete", "restore"].includes(String(action))) {
    return "אין הרשאה לבצע את הפעולה.";
  }

  const db = resourceDb();
  const { data: row } = await db.from("community_resources")
    .select("created_by,editor_ids,deleted_at").eq("id", id).maybeSingle();
  if (!row || Boolean(row.deleted_at) !== (action === "restore")) return "המשאב אינו זמין לפעולה הזו.";
  const canDelete = row.created_by === actor.id || row.editor_ids.includes(actor.id);
  if (!actor.manager && (action !== "delete" || !canDelete)) return "אין הרשאה לבצע את הפעולה.";

  const patch = action === "approve" ? { pending: false }
    : action === "delete" ? { deleted_at: new Date().toISOString() }
    : action === "restore" ? { deleted_at: null, hidden: true }
    : { hidden: action === "pause" };
  const { data, error } = await db.from("community_resources").update({
    ...patch, version: version + 1, editor_id: actor.id, updated_at: new Date().toISOString(),
  }).eq("id", id).eq("version", version).select("id").maybeSingle();
  if (error || !data) return "הפעולה לא נשמרה. רענני את העמוד ונסי שוב.";
  refreshResources();
  return null;
}

export async function saveResourceNote(form: FormData) {
  const actor = await resourceActor();
  const key = form.get("key");
  const body = String(form.get("body") || "").trim();
  const version = Number(form.get("version"));
  if (!actor || (key !== "second-hand" && !(key === "announcement" && actor.manager))) return "אין הרשאת עריכה.";
  if (body.length > 6000 || /chat\.whatsapp\.com/i.test(body)) return "יש לקצר את הטקסט ולהשאיר קישורי הזמנה מחוץ להמלצות.";
  const { data, error } = await resourceDb().from("community_resource_notes")
    .update({ body, version: version + 1, pending: key === "second-hand", editor_id: actor.id })
    .eq("key", key).eq("version", version).select("key").maybeSingle();
  if (error || !data) return "השמירה לא הצליחה. כדאי לרענן ולנסות שוב.";
  refreshResources();
  if (key === "announcement") revalidatePath("/admin", "layout");
  return null;
}

export async function approveResourceNote(form: FormData) {
  if (!(await resourceActor())?.manager) return;
  await resourceDb().from("community_resource_notes").update({ pending: false })
    .eq("key", "second-hand").eq("version", Number(form.get("version")));
  refreshResources();
}

export async function restoreResourceVersion(form: FormData) {
  const actor = await resourceActor();
  const entryId = String(form.get("historyId") || "");
  if (!actor?.manager || !/^\d+$/.test(entryId)) return;
  const db = resourceDb();
  const { data: entry } = await db.from("community_resource_history").select("source,snapshot")
    .eq("id", entryId).maybeSingle();
  if (!entry) return;
  const prior = entry.snapshot;

  if (entry.source === "community_resources" && resourceId.test(prior.id)) {
    const { data: row } = await db.from("community_resources").select("version").eq("id", prior.id).is("deleted_at", null).maybeSingle();
    if (!row) return;
    const { error } = await db.from("community_resources").update({
      title: prior.title, description: prior.description, destination: prior.destination,
      image_url: prior.image_url, network: prior.network, network_position: prior.network_position ?? null, pending: false,
      updated_at: new Date().toISOString(), editor_id: actor.id, version: row.version + 1,
    }).eq("id", prior.id).eq("version", row.version);
    if (error) throw new Error("Could not restore resource");
  } else if (entry.source === "community_resource_notes" && ["second-hand", "announcement"].includes(prior.key)) {
    const { data: row } = await db.from("community_resource_notes").select("version").eq("key", prior.key).maybeSingle();
    if (!row) return;
    const { error } = await db.from("community_resource_notes").update({
      body: prior.body, pending: false, editor_id: actor.id, version: row.version + 1,
    }).eq("key", prior.key).eq("version", row.version);
    if (error) throw new Error("Could not restore note");
  }
  refreshResources();
}

export async function grantInstructorAccess(form: FormData) {
  const actor = await resourceActor();
  if (!actor?.manager) return "אין לך הרשאה לשנות תפקידים.";
  const account = String(form.get("account") || "").trim();
  if (account.length > 320 || (!resourceId.test(account) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account))) {
    return "יש להזין כתובת מייל או UID של חשבון קיים.";
  }
  const { data, error } = await resourceDb().rpc("grant_cardless_instructor", { p_manager: actor.id, p_account: account });
  if (error) return "לא הצלחנו לעדכן את ההרשאה.";
  if (!data) return "לא נמצא חשבון מתאים או שההרשאה לא עודכנה.";
  refreshResources();
  revalidatePath("/admin");
  return null;
}

export async function loadResourceEducatorRows() {
  if (!await resourceActor()) throw new Error("Resource editor access required");
  return resourceEducatorRows();
}
