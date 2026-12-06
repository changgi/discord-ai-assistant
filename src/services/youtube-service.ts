// src/services/youtube-service.ts
let google: any;
try { google = require("googleapis").google; } catch { google = null; }
import { config } from "../utils/config";
import { logger } from "../utils/logger";

const MOD = "YouTube";

function getYT() {
  return google.youtube({ version: "v3", auth: config.youtube.apiKey });
}

// ── 영상 검색 ──
export async function searchVideos(query: string, limit = 10): Promise<any[]> {
  logger.debug(MOD, `영상 검색: "${query}"`);

  const yt = getYT();
  const res = await yt.search.list({
    part: ["snippet"],
    q: query,
    channelId: config.youtube.channelId || undefined,
    type: ["video"],
    maxResults: limit,
    order: "relevance",
  });

  return (res.data.items || []).map((item) => ({
    videoId: item.id?.videoId,
    title: item.snippet?.title,
    description: item.snippet?.description?.slice(0, 200),
    publishedAt: item.snippet?.publishedAt,
    thumbnail: item.snippet?.thumbnails?.medium?.url,
    url: `https://youtu.be/${item.id?.videoId}`,
  }));
}

// ── 채널 통계 ──
export async function getChannelStats(): Promise<any> {
  logger.debug(MOD, "채널 통계 조회");

  if (!config.youtube.channelId) {
    return { error: "YOUTUBE_CHANNEL_ID가 설정되지 않았습니다." };
  }

  const yt = getYT();
  const res = await yt.channels.list({
    part: ["statistics", "snippet"],
    id: [config.youtube.channelId],
  });

  const ch = res.data.items?.[0];
  if (!ch) return { error: "채널을 찾을 수 없습니다." };

  return {
    name: ch.snippet?.title,
    subscribers: Number(ch.statistics?.subscriberCount || 0),
    totalViews: Number(ch.statistics?.viewCount || 0),
    videoCount: Number(ch.statistics?.videoCount || 0),
    description: ch.snippet?.description?.slice(0, 300),
  };
}

// ── 영상 상세 정보 + 댓글 ──
export async function getVideoDetails(videoId: string): Promise<any> {
  logger.debug(MOD, `영상 상세: ${videoId}`);

  const yt = getYT();

  // 영상 정보
  const videoRes = await yt.videos.list({
    part: ["snippet", "statistics"],
    id: [videoId],
  });

  const video = videoRes.data.items?.[0];
  if (!video) return { error: "영상을 찾을 수 없습니다." };

  // 댓글 (최대 20개)
  let comments: any[] = [];
  try {
    const commentRes = await yt.commentThreads.list({
      part: ["snippet"],
      videoId,
      maxResults: 20,
      order: "relevance",
    });

    comments = (commentRes.data.items || []).map((c) => ({
      author: c.snippet?.topLevelComment?.snippet?.authorDisplayName,
      text: c.snippet?.topLevelComment?.snippet?.textDisplay?.slice(0, 200),
      likes: c.snippet?.topLevelComment?.snippet?.likeCount,
      publishedAt: c.snippet?.topLevelComment?.snippet?.publishedAt,
    }));
  } catch (e) {
    logger.warn(MOD, "댓글 조회 실패 (비활성화된 영상일 수 있음)");
  }

  return {
    title: video.snippet?.title,
    description: video.snippet?.description?.slice(0, 500),
    publishedAt: video.snippet?.publishedAt,
    views: Number(video.statistics?.viewCount || 0),
    likes: Number(video.statistics?.likeCount || 0),
    comments: Number(video.statistics?.commentCount || 0),
    commentList: comments,
    url: `https://youtu.be/${videoId}`,
  };
}
