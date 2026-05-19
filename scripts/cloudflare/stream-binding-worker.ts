type StreamVideoLike = {
  uid: string;
  creator?: string;
  created?: string;
  duration?: number;
  meta?: { name?: string } & Record<string, unknown>;
  playback?: {
    hls?: string;
    dash?: string;
  };
  preview?: string;
  readyToStream?: boolean;
  requireSignedURLs?: boolean;
  size?: number;
  status?: {
    state?: string;
    pctComplete?: string;
    errorReasonCode?: string;
    errorReasonText?: string;
  };
  thumbnail?: string;
};

type StreamBindingLike = {
  videos: {
    list(options?: { limit?: number; after?: string }): Promise<unknown>;
  };
  video(id: string): {
    details(): Promise<unknown>;
  };
};

type Env = {
  STREAM: StreamBindingLike;
};

const coerceVideoArray = (payload: unknown): StreamVideoLike[] => {
  if (Array.isArray(payload)) {
    return payload as StreamVideoLike[];
  }

  if (
    payload &&
    typeof payload === "object" &&
    "result" in payload &&
    Array.isArray((payload as { result: unknown }).result)
  ) {
    return (payload as { result: StreamVideoLike[] }).result;
  }

  throw new Error("Unexpected Stream videos.list() payload shape");
};

const coerceVideo = (payload: unknown): StreamVideoLike => {
  const record = payload as Record<string, unknown> | null;
  if (!record || typeof record !== "object") {
    throw new Error("Unexpected Stream video details payload shape");
  }

  const maybePlayback =
    record.playback && typeof record.playback === "object"
      ? (record.playback as { hls?: string; dash?: string })
      : undefined;
  const maybeStatus =
    record.status && typeof record.status === "object"
      ? (record.status as {
          state?: string;
          pctComplete?: string;
          errorReasonCode?: string;
          errorReasonText?: string;
        })
      : undefined;

  return {
    uid: typeof record.uid === "string" ? record.uid : "",
    creator: typeof record.creator === "string" ? record.creator : undefined,
    created: typeof record.created === "string" ? record.created : undefined,
    duration: typeof record.duration === "number" ? record.duration : undefined,
    meta:
      record.meta && typeof record.meta === "object"
        ? (record.meta as StreamVideoLike["meta"])
        : undefined,
    playback: maybePlayback,
    preview: typeof record.preview === "string" ? record.preview : undefined,
    readyToStream:
      typeof record.readyToStream === "boolean" ? record.readyToStream : undefined,
    requireSignedURLs:
      typeof record.requireSignedURLs === "boolean"
        ? record.requireSignedURLs
        : undefined,
    size: typeof record.size === "number" ? record.size : undefined,
    status: maybeStatus,
    thumbnail: typeof record.thumbnail === "string" ? record.thumbnail : undefined,
  };
};

const worker = {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url);

    if (url.pathname === "/videos") {
      const limit = Math.max(
        1,
        Math.min(1000, Number(url.searchParams.get("limit") ?? "100")),
      );
      const videos = await env.STREAM.videos.list({
        limit,
        after: url.searchParams.get("after") ?? undefined,
      });

      return Response.json(coerceVideoArray(videos));
    }

    if (url.pathname.startsWith("/videos/")) {
      const uid = url.pathname.slice("/videos/".length);
      if (!uid) {
        return Response.json({ message: "Missing video UID" }, { status: 400 });
      }

      const video = await env.STREAM.video(uid).details();
      const mappedVideo = coerceVideo(video);
      if (!mappedVideo.uid) {
        mappedVideo.uid = uid;
      }
      return Response.json(mappedVideo);
    }

    return Response.json({ message: "Not found" }, { status: 404 });
  },
};

export default worker;
