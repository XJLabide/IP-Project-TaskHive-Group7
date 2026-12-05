import { ok, requireUser } from "@/lib/api/response";
import { completionFailureResponse } from "@/lib/completion/http";
import { getCompletionView } from "@/lib/completion/service";

export const runtime = "nodejs";

/** Participant-only completion snapshot for the Poster and assigned Tasker. */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const authResult = await requireUser(request);
  if (authResult.response) return authResult.response;

  const { id } = await context.params;
  const result = await getCompletionView(authResult.session.user.id, id);
  if (!result.ok) return completionFailureResponse(result);

  return ok(result.view);
}
