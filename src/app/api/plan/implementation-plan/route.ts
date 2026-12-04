import { planningDocument } from "@/lib/ai/planningDocument";

export const maxDuration = 180;
export function POST(request: Request) {
  return planningDocument(request, "plan");
}
