import { UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type Applicant = {
  id: string;
  name: string;
  offer: number;
  note: string;
};

const applicants: Applicant[] = [
  {
    id: "app_verified",
    name: "Marco Cruz",
    offer: 450,
    note: "I live nearby and can start now.",
  },
  {
    id: "app_pending",
    name: "Ana Reyes",
    offer: 430,
    note: "I can deliver before 5 PM.",
  },
];

export function ApplicantList() {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-bold">Applicants</h2>
          <span className="text-sm text-zinc-500 dark:text-zinc-400">{applicants.length} applicants</span>
        </div>

        <ul className="mt-4 grid gap-3">
          {applicants.map((applicant) => {
            return (
              <li
                className="grid gap-3 rounded-xl border border-zinc-100 p-4 dark:border-zinc-800"
                key={applicant.id}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold">{applicant.name}</p>
                    <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{applicant.note}</p>
                  </div>
                  <p className="text-sm font-bold">PHP {applicant.offer}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    className="ml-auto"
                    size="sm"
                    type="button"
                  >
                    <UserCheck className="h-4 w-4" />
                    Select Tasker
                  </Button>
                </div>

              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
