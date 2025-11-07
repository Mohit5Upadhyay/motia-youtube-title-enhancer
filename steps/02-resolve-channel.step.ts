import { EventConfig } from "motia";

// Step 2: We are resolving the channel name and email-- to get channel ID -by YT API

export const config: EventConfig = {
  name: "ResolveChannel",
  type: "event",
  subscribes: ["yt.submit"], // based on this event from previous step
  emits: ["yt.channel.resolved", "yt.channel.error"],
};

export const handler = async (eventData: any, { emit, logger, state }: any) => {
  let jobId: string | undefined;
  let email: string | undefined;

  try {
    const data = eventData || {};
    jobId = data.jobId;
    const channel = data.channel;
    email = data.email;

    logger.info("Received ResolveChannel event", { jobId, channel, email });

    const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY;

    if (!YOUTUBE_API_KEY) {
      throw new Error("YOUTUBE_API_KEY is not set in environment variables");
    }

    const jobData = await state.get(`job:${jobId}`); // get all data

    // update status to in-progress
    await state.set(`job:${jobId}`, {
      ...jobData,
      status: "resolving_channel",
    });

    let channelId: string | null = null;
    let channelName: string = "";

    // Handle YT name or YT Channel ID resolution
    if (channel.startsWith("@")) {
      const handle = channel.substring(1); // remove '@'

      // Fetch channel details by handle
      const searchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=channel&q=${encodeURIComponent(
        handle
      )}&key=${YOUTUBE_API_KEY}`;

      // Fetch Request
      const searchResponse = await fetch(searchUrl);

      // data received
      const searchData = await searchResponse.json();

      // must have some data
      if (searchData.items && searchData.items.length > 0) {
        channelId = searchData.items[0].snippet.channelId;
        channelName = searchData.items[0].snippet.title;
      }
    } else {
      // by Name search
      const searchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=channel&q=${encodeURIComponent(
        channel
      )}&key=${YOUTUBE_API_KEY}`;

      // Fetch Request
      const searchResponse = await fetch(searchUrl);

      // data received
      const searchData = await searchResponse.json();

      // must have some data
      if (searchData.items && searchData.items.length > 0) {
        channelId = searchData.items[0].snippet.channelId;
        channelName = searchData.items[0].snippet.title;
      }
    }

    if (!channelId) {
      logger.error("Channel not found on YouTube", { channel });
      await state.set(`job:${jobId}`, {
        ...jobData,
        status: "failed",
        error: "Channel not found on YouTube",
      });
      await emit({
        topic: "yt.channel.error",
        data: {
          jobId,
          email,
        },
      });

      return;
    }

    // await state.set(`job:${jobId}`, {
    //     ...jobData,
    //     status: 'channel_resolved',
    //     channelId,
    //     channelName
    // });

    await emit({
      topic: "yt.channel.resolved",
      data: {
        jobId,
        email,
        channelId,
        channelName,
      },
    });

    return;
  } catch (error: any) {
    logger.error("Error in ResolveChannel handler", { error: error.message });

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
      topic: "yt.channel.error",
      data: {
        jobId,
        email,
        error:
          "Failed to resolve channel information, Please check the channel name and try again.",
      },
    });
  }
};
