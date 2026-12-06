// src/tools/youtube.ts
import * as youtubeService from "../services/youtube-service";

export async function search(query: string, limit?: number) {
  return youtubeService.searchVideos(query, limit || 10);
}

export async function channelStats() {
  return youtubeService.getChannelStats();
}

export async function videoDetails(videoId: string) {
  return youtubeService.getVideoDetails(videoId);
}
