import { EventConfig } from "motia";

// Step 4: We are generating AI titles for the fetched videos = OpenAI  to generate improved titles

export const config: EventConfig = {
  name: "GenerateAITitles",
  type: "event",
  subscribes: ["yt.videos.fetched"], // based on this event from previous step
  emits: ["yt.titles.ready", "yt.titles.error"],
};


interface Video {
    videoId: string;
    title: string;
    description: string;
    url: string;
    publishedAt: string;
    thumbnail: string;
}

interface ImprovedTitle {
    original: string; // original title
    improved: string; // improved title
    rational: string; // why to fix this title ?
    url: string; // video URL
}

export const handler = async (eventData: any, { emit, logger, state }: any) => {

    let jobId: string | undefined;
    let email: string | undefined;

    try {

         // grab all data
        const data = eventData || {};
        jobId = data.jobId;
        const channelName = data.channelName;
        const videos = data.videos;
        email = data.email;


        logger.info("Received FetchVideos event", { jobId, email, channelName, videoCount: videos.length, });

        const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

        if (!OPENAI_API_KEY) {
            throw new Error("OPENAI_API_KEY is not set in environment variables");
        }

        const jobData = await state.get(`job:${jobId}`); // get all data

        // update status to in-progress
        await state.set(`job:${jobId}`, {
        ...jobData,
        status: "generating_ai_titles",
        });

        const videoTitles = videos.map((v: Video , idx: number) => `${idx + 1}. "${v.title}"`).join("\n");
        
        const prompt = `You are a Youtube title optimzation expert. Below are ${videos.length} videos titles from a Youtube channel named "${channelName}".

for each title, provide:
1. An improved, SEO-friendly, engaging title ad likely to get more clicks.
2. A brief rationale (1-2 sentences) explaining why the new title is better.


Guidelines:
- keep the core topics authenticity
- use action verbs, numbers & some specific values propositions
- make t curiosity- inducing without being clickbait
- optimize for searchability and clarity

Video Titles:

${videoTitles}
Provide your response in JSON array format as below:
{
    "titles":[
        {
            "original": "...",
            "improved": "...",
            "rational": "...",
        }
    ]
}`;

    //     const response = await fetch("https://api.openai.com/v1/chat/completions", {
    //         method: "POST",
    //         headers: {
    //             "Content-Type": "application/json",
    //             'Authorization': `Bearer ${OPENAI_API_KEY}`,
    //         },
    //         body: JSON.stringify({
    //             model: "gpt-4o-mini",
    //             messages: [
    //                 { role: "system", content: "You are SEO and engage expert, who helps creators to help improve their video titles." },
    //                 { role: "user", content: prompt }
    //             ],
    //             temperature: 0.7,
    //             response_format: { type: 'json_object'}
    //     })
    // })

    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
    method: "POST",
    headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
        model: "gemini-2.0-flash",
        messages: [
            { role: "system", content: "You are SEO and engage expert, who helps creators to improve their video titles." },
            { role: "user", content: prompt }
        ],
        temperature: 0.7,
        response_format: { type: "json_object" }
    })
});


    if(!response.ok){
        const errorData = await response.json();
        throw new Error(`OpenAI API error: ${errorData.error?.message} || 'unknown ai error'`);
    }


    const aiResponse = await response.json();
    const aiContent = aiResponse.choices[0].message.content;

    const parsedResponse = JSON.parse(aiContent);


    const improvedTitles: ImprovedTitle[] = parsedResponse.titles.map((title: any , idx: number) => ({
        original: title.original,
        improved: title.improved,
        rational: title.rational,
        url: videos[idx]?.url || "",
    }))

    logger.info("Generated improved titles using AI", { jobId, improvedCount: improvedTitles.length });

    // update job state & emit

    await state.set(`job:${jobId}`, {
      ...jobData,
      status: "ai_titles_generated",
      improvedTitles,
    });

    await emit({
      topic: "yt.titles.ready",
      data: {
        jobId,
        channelName,
        email,
        improvedTitles,
      },
    });


    } catch (error: any) {
    logger.error("Error in GenerateAITitles handler", { error: error.message });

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
      topic: "yt.titles.error",
      data: {
        jobId,
        email,
        error:
          "Failed to generate AI titles, Please try again later.",
      },
    });
  }

}