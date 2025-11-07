import { EventConfig } from "motia";

// Step 3: We are fetching videos from the resolved channel ID from YT Channel API

export const config: EventConfig = {
  name: "FetchVideos",
  type: "event",
  subscribes: ["yt.channel.resolved"], // based on this event from previous step
  emits: ["yt.videos.fetched", "yt.videos.error"],
};


interface Video {
    videoId: string;
    title: string;
    description: string;
    url: string;
    publishedAt: string;
    thumbnail: string;
}

export const handler = async (eventData: any, { emit, logger, state }: any) => {

    let jobId: string | undefined;
    let email: string | undefined;

    try {
        
        // grab all data
        const data = eventData || {};
        jobId = data.jobId;
        const channelId = data.channelId;
        const channelName = data.channelName;
        email = data.email;


        logger.info("Received FetchVideos event", { jobId, channelId, email, channelName, });

        const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY;

        if (!YOUTUBE_API_KEY) {
            throw new Error("YOUTUBE_API_KEY is not set in environment variables");
        }

        const jobData = await state.get(`job:${jobId}`); // get all data

        // update status to in-progress
        await state.set(`job:${jobId}`, {
        ...jobData,
        status: "fetching_videos",
        });


        const searchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&channelId=${channelId}&order=date&type=video&maxResults=2&key=${YOUTUBE_API_KEY}`;


        const response = await fetch(searchUrl);

        const youtubeData = await response.json();

        if(!youtubeData.items || youtubeData.items.length === 0){
            logger.warn("No videos found for the channel", { jobId,channelId });

            await state.set(`job:${jobId}`, {
                ...jobData,
                status: "failed",
                error: "No videos found for the specified channel.",
            });

            await emit({
                topic: "yt.videos.error",
                data: {
                    jobId,
                    email,
                    error: "No videos found for this channel.",
                },
            });

            return;
        }

        // if data found, map the videos
        const videos: Video[] = youtubeData.items.map((item: any) => ({
            videoId: item.id.videoId,
            title: item.snippet.title,
            description: item.snippet.description,
            url: `https://www.youtube.com/watch?v=${item.id.videoId}`,
            publishedAt: item.snippet.publishedAt,
            thumbnail: item.snippet.thumbnails?.default.url || "",
        }));


        logger.info("Videos fetched successfully", { jobId, videoCount: videos.length });


        // UPDATE STATE AND EMIT EVENT
        await state.set(`job:${jobId}`, {
            ...jobData,
            status: "videos_fetched",
            videos,
        });

        await emit({
            topic: "yt.videos.fetched",
            data: {
                jobId,
                channelName,
                email,
                videos,
            },
        });

    } catch (error: any) {
    logger.error("Error in FetchVideos handler", { error: error.message });

    if (!jobId || !email) {
      logger.error("Missing jobId or email, cannot send  error notification");
      return;
    }

    const jobData = await state.get(`job:${jobId}`);
    
    await state.set(`job:${jobId}`, {
      ...jobData,
      status: "failed",
      error: error.message,
    });

    await emit({
      topic: "yt.videos.error",
      data: {
        jobId,
        email,
        error:
          "Failed to fetch videos, Please try again later.",
      },
    });
  }
}