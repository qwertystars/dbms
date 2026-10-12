import { useEffect, useState } from "react";
import { api, errorMessage } from "~/client/api";
import { CreateFamilyForm, FamilyCard, type FamilyListItem } from "~/client/components/families";
import {
  Alert,
  Card,
  EmptyState,
  Icon,
  PageHeader,
  Skeleton,
  plural,
} from "~/client/components/ui";

export function FamiliesPage() {
  const [families, setFamilies] = useState<FamilyListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api("GET", "/api/v1/families").then((res) => {
      if (res.status === 200) setFamilies(res.body.families ?? []);
      else {
        setFamilies([]);
        setError(errorMessage(res, "Could not load your families."));
      }
    });
  }, []);

  return (
    <>
      <PageHeader
        eyebrow={
          <>
            <Icon name="users" size={15} />
            Your spaces
          </>
        }
        title="Families"
        description={
          families && families.length > 0
            ? `You belong to ${plural(families.length, "family", "families")}. Each one has its own people, asks and tree.`
            : "Families you create or join appear here."
        }
      />
      <div className="grid-2">
        <div className="stack-sm">
          {error && <Alert onClose={() => setError(null)}>{error}</Alert>}
          {families === null ? (
            <>
              <Skeleton height={84} />
              <Skeleton height={84} />
              <Skeleton height={84} />
            </>
          ) : families.length === 0 ? (
            <div className="card">
              <EmptyState art="tree" title="Start with your own family">
                Create a space below, then add yourself and your parents. You can invite relatives
                afterwards.
              </EmptyState>
            </div>
          ) : (
            families.map((item, i) => <FamilyCard key={item.family.id} item={item} index={i} />)
          )}
        </div>
        <div className="stack">
          <Card title="Create a family" description="You will be its creator.">
            <CreateFamilyForm onError={setError} />
          </Card>
          <Card title="Private by default">
            <p className="muted small">
              Only invited accounts can see a family's people, asks and posts. Being someone's
              friend never grants access to their family.
            </p>
          </Card>
        </div>
      </div>
    </>
  );
}
