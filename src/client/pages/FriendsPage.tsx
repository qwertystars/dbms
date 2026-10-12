import { useCallback, useEffect, useState, type SubmitEvent } from "react";
import { api, errorMessage } from "~/client/api";
import { useAuth } from "~/client/auth";
import {
  Alert,
  Avatar,
  Card,
  CopyField,
  EmptyState,
  Field,
  Icon,
  PageHeader,
  Skeleton,
  plural,
  timeAgo,
  useBusy,
} from "~/client/components/ui";

interface FriendRequest {
  id: string;
  senderAccountId: string;
  receiverAccountId: string;
  createdAt: string;
  sender: { displayName: string };
  receiver: { displayName: string };
}

export function FriendsPage() {
  const { me } = useAuth();
  const [friends, setFriends] = useState<{ friend: { id: string; displayName: string } }[] | null>(
    null,
  );
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [sending, runSend] = useBusy();
  const [responding, setResponding] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [friendsRes, requestsRes] = await Promise.all([
      api("GET", "/api/v1/friends"),
      api("GET", "/api/v1/friends/requests"),
    ]);
    setFriends(friendsRes.status === 200 ? friendsRes.body.friends ?? [] : []);
    if (requestsRes.status === 200) setRequests(requestsRes.body.requests ?? []);
    if (friendsRes.status !== 200) setError(errorMessage(friendsRes, "Could not load friends."));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function sendRequest(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const accountId = String(new FormData(formEl).get("accountId") ?? "").trim();
    if (!accountId) return;
    const res = await runSend(() => api("POST", "/api/v1/friends/requests", { accountId }));
    if (!res || res.status !== 201) {
      setError(res ? errorMessage(res, "Could not send that request.") : null);
      return;
    }
    formEl.reset();
    setError(null);
    setNotice(
      res.body.accepted
        ? "They had already asked you, so you are now friends."
        : "Request sent. They will see it next time they sign in.",
    );
    await load();
  }

  async function unfriend(friend: { id: string; displayName: string }) {
    if (!window.confirm(`Remove ${friend.displayName} from your friends?`)) return;
    setResponding(friend.id);
    try {
      const res = await api("DELETE", `/api/v1/friends/${friend.id}`);
      if (res.status !== 200) {
        setError(errorMessage(res, "Could not remove that friend."));
        return;
      }
      setError(null);
      setNotice(`${friend.displayName} is no longer in your friends.`);
      await load();
    } finally {
      setResponding(null);
    }
  }

  async function respond(requestId: string, action: "accept" | "reject" | "cancel") {
    setResponding(requestId);
    try {
      const res = await api("POST", `/api/v1/friends/requests/${requestId}/${action}`);
      if (res.status !== 200) {
        setError(errorMessage(res, `Could not ${action} that request.`));
        return;
      }
      setError(null);
      await load();
    } finally {
      setResponding(null);
    }
  }

  const incoming = requests.filter((r) => r.receiverAccountId === me?.id);
  const outgoing = requests.filter((r) => r.senderAccountId === me?.id);

  return (
    <>
      <PageHeader
        eyebrow={
          <>
            <Icon name="heart" size={15} />
            People you know
          </>
        }
        title="Friends"
        description="Friends connect your accounts across families. Friendship never grants access to anyone's family."
      />

      <div className="stack">
        {error && <Alert onClose={() => setError(null)}>{error}</Alert>}
        {notice && (
          <Alert kind="success" onClose={() => setNotice(null)}>
            {notice}
          </Alert>
        )}

        <div className="grid-2">
          <div className="stack">
            {incoming.length > 0 && (
              <Card
                title="Asked to connect"
                description={`${plural(incoming.length, "request")} waiting`}
                flush
              >
                <ul className="list">
                  {incoming.map((request) => (
                    <li key={request.id} className="list-item">
                      <Avatar name={request.sender.displayName} size="sm" />
                      <div className="list-item-main">
                        <div className="list-item-title">{request.sender.displayName}</div>
                        <div className="list-item-meta">{timeAgo(request.createdAt)}</div>
                      </div>
                      <div className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={responding === request.id}
                          onClick={() => void respond(request.id, "accept")}
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          disabled={responding === request.id}
                          onClick={() => void respond(request.id, "reject")}
                        >
                          Decline
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            <Card
              title="Your friends"
              description={friends ? plural(friends.length, "friend") : undefined}
              flush
            >
              {friends === null ? (
                <div className="card-body">
                  <Skeleton height={44} />
                </div>
              ) : friends.length === 0 ? (
                <EmptyState art="people" title="No friends yet">
                  Share your account ID with someone, or paste theirs to send a request.
                </EmptyState>
              ) : (
                <ul className="list">
                  {friends.map(({ friend }) => (
                    <li key={friend.id} className="list-item">
                      <Avatar name={friend.displayName} size="sm" />
                      <div className="list-item-main">
                        <div className="list-item-title">{friend.displayName}</div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={responding === friend.id}
                        onClick={() => void unfriend(friend)}
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            {outgoing.length > 0 && (
              <Card title="Sent" description="Waiting for an answer" flush>
                <ul className="list">
                  {outgoing.map((request) => (
                    <li key={request.id} className="list-item">
                      <Avatar name={request.receiver.displayName} size="sm" />
                      <div className="list-item-main">
                        <div className="list-item-title">{request.receiver.displayName}</div>
                        <div className="list-item-meta">Sent {timeAgo(request.createdAt)}</div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={responding === request.id}
                        onClick={() => void respond(request.id, "cancel")}
                      >
                        Cancel
                      </button>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>

          <div className="stack">
            <Card title="Add a friend" description="Requests are sent by account ID.">
              <form onSubmit={sendRequest} className="form">
                <Field label="Their account ID">
                  <input
                    className="input"
                    name="accountId"
                    required
                    placeholder="Paste an account ID"
                    autoComplete="off"
                  />
                </Field>
                <div>
                  <button type="submit" className="btn btn-primary" disabled={sending}>
                    <Icon name="send" size={17} />
                    {sending ? "Sending…" : "Send request"}
                  </button>
                </div>
              </form>
            </Card>
            <Card title="Your account ID" description="Share this so relatives can add you.">
              {me?.id ? <CopyField value={me.id} label="Your account ID" /> : null}
            </Card>
            <Card title="Friendship is not access">
              <p className="muted small">
                A friend sees nothing of your families: no people, no asks, no posts. Family access
                only ever comes from an invitation.
              </p>
            </Card>
          </div>
        </div>
      </div>
    </>
  );
}
