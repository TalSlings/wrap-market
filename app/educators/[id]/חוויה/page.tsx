import { notFound, redirect } from "next/navigation";
import { getDirectoryData } from "@/lib/educators";
import { educatorPath, findEducatorByPath } from "@/lib/educator-paths";

export const dynamic = "force-dynamic";

export default async function EducatorExperienceLink({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { educators } = await getDirectoryData();
  const educator = findEducatorByPath(educators, id);
  if (!educator) notFound();
  redirect(`${encodeURI(educatorPath(educator))}#share-experience`);
}
