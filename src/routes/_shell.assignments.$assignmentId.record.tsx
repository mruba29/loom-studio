import { createFileRoute } from "@tanstack/react-router";
import { StudioPage } from "./_shell.record";
import { getAssignmentById } from "@/lib/assignments";

export const Route = createFileRoute("/_shell/assignments/$assignmentId/record")({
  head: ({ params }) => {
    const assignment = getAssignmentById(params.assignmentId);
    return {
      meta: [
        {
          title: assignment
            ? `${assignment.title} — Recording Studio — TRUSTGRID`
            : "Assignment Recording — TRUSTGRID",
        },
      ],
    };
  },
  component: AssignmentRecordPage,
});

function AssignmentRecordPage() {
  const { assignmentId } = Route.useParams();
  return <StudioPage initialAssignmentId={assignmentId} />;
}
