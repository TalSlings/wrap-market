import { notFound, redirect } from "next/navigation";
import { getDirectoryData } from "@/lib/educators";
import { educatorPath, findEducatorByPath } from "@/lib/educator-paths";

export const dynamic = "force-dynamic";

export default async function EducatorExperienceLink({ params }: { params: Promise<{ id: string; action: string }> }) {
  const { id, action } = await params;
  if (action !== "חוויה" && action.toUpperCase() !== encodeURIComponent("חוויה")) notFound();
  const { educators } = await getDirectoryData();
  const educator = findEducatorByPath(educators, id);
  if (!educator) notFound();
  redirect(`${encodeURI(educatorPath(educator))}#share-experience`);
}
