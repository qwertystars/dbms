import { useCallback, useEffect, useState, type SubmitEvent } from "react";
import { useParams } from "react-router-dom";
import { api, errorMessage } from "~/client/api";
import { useAuth } from "~/client/auth";
import { FamilyHeader, useFamily } from "~/client/components/FamilyNav";
import { PostCard, type FeedPost } from "~/client/components/PostCard";
import {
  Alert,
  Avatar,
  EmptyState,
  ErrorState,
  Icon,
  PageSkeleton,
  Skeleton,
  useBusy,
} from "~/client/components/ui";

export function FeedPage() {
  const { familyId } = useParams<{ familyId: string }>();
  const family = useFamily(familyId);
  const { me } = useAuth();
  const [posts, setPosts] = useState<FeedPost[] | null>(null);
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [posting, runPost] = useBusy();
  const [loadingMore, runMore] = useBusy();

  const load = useCallback(async () => {
    const res = await api("GET", `/api/v1/families/${familyId}/posts`);
    if (res.status === 200) {
      setPosts(res.body.posts ?? []);
      setCursor(res.body.nextCursor);
    } else {
      setPosts([]);
      setError(errorMessage(res, "Could not load the feed."));
    }
  }, [familyId]);

  useEffect(() => {
    setPosts(null);
    void load();
  }, [load]);

  if (family.error) {
    return (
      <ErrorState
        title="Could not open this family"
        message={family.error}
        onRetry={family.reload}
      />
    );
  }
  if (!family.data) return <PageSkeleton />;

  async function createPost(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const body = String(new FormData(formEl).get("body") ?? "").trim();
    if (!body) return;
    const res = await runPost(() => api("POST", `/api/v1/families/${familyId}/posts`, { body }));
    if (!res || res.status !== 201) {
      setError(res ? errorMessage(res, "Could not publish your post.") : null);
      return;
    }
    formEl.reset();
    setError(null);
    await load();
  }

  async function loadMore() {
    if (!cursor) return;
    const res = await runMore(() =>
      api("GET", `/api/v1/families/${familyId}/posts?cursor=${encodeURIComponent(cursor)}`),
    );
    if (!res || res.status !== 200) {
      setError(res ? errorMessage(res, "Could not load older posts.") : null);
      return;
    }
    setPosts((prev) => [...(prev ?? []), ...(res.body.posts ?? [])]);
    setCursor(res.body.nextCursor);
  }

  function patchPost(postId: string, patch: Partial<FeedPost>) {
    setPosts((prev) => (prev ?? []).map((p) => (p.id === postId ? { ...p, ...patch } : p)));
  }

  return (
    <>
      <FamilyHeader
        familyId={familyId!}
        family={family.data.family}
        role={family.data.membership.role}
      />

      <div className="feed">
        {error && <Alert onClose={() => setError(null)}>{error}</Alert>}

        <form onSubmit={createPost} className="card composer">
          <div className="composer-row">
            <Avatar name={me?.displayName} />
            <label className="composer-field">
              <span className="visually-hidden">New post</span>
              <textarea
                className="textarea"
                name="body"
                placeholder={`Share something with ${family.data.family.name}…`}
                required
                maxLength={5000}
              />
            </label>
          </div>
          <div className="composer-footer">
            <span className="muted tiny">
              <Icon name="lock" size={13} /> Only this family can see it.
            </span>
            <button type="submit" className="btn btn-primary" disabled={posting}>
              <Icon name="send" size={17} />
              {posting ? "Posting…" : "Share"}
            </button>
          </div>
        </form>

        {posts === null ? (
          <div className="stack-sm" role="status" aria-label="Loading posts">
            <Skeleton height={132} />
            <Skeleton height={132} />
          </div>
        ) : posts.length === 0 ? (
          <div className="card">
            <EmptyState art="feed" title="Nothing shared yet">
              Births, weddings, exam results, a new job — the small news belongs here too.
            </EmptyState>
          </div>
        ) : (
          posts.map((post) => (
            <PostCard
              key={post.id}
              familyId={familyId!}
              post={post}
              me={me}
              role={family.data!.membership.role}
              onPatch={patchPost}
              onRemove={(postId) => setPosts((prev) => (prev ?? []).filter((p) => p.id !== postId))}
              onError={setError}
            />
          ))
        )}

        {cursor && (
          <div className="row" style={{ justifyContent: "center" }}>
            <button
              type="button"
              className="btn"
              onClick={() => void loadMore()}
              disabled={loadingMore}
            >
              {loadingMore ? "Loading…" : "Load older posts"}
            </button>
          </div>
        )}
      </div>
    </>
  );
}
