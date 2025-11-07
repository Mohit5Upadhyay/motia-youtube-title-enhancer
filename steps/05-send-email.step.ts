import { EventConfig } from "motia";

// Step 5: We are sending email notifications for the generated AI titles

export const config: EventConfig = {
  name: "SendEmailNotifications",
  type: "event",
  subscribes: ["yt.titles.ready"], // based on this event from previous step
  emits: ["yt.email.send"],
};


interface ImprovedTitle {
    original: string; // original title
    improved: string; // improved title
    rational: string; // why to fix this title ?
    url: string; // video URL
}

export const handler = async (eventData: any, { emit, logger, state }: any) => {

    let jobId: string | undefined;

    try {

        // grab all data
        const data = eventData || {};
        jobId = data.jobId;
        const channelName = data.channelName;
        const improvedTitles: ImprovedTitle[] = data.improvedTitles;
        const email = data.email;

        logger.info("Received GeneratedTitles | Sending Email", { jobId, email, channelName, titleCount: improvedTitles.length, });

        const RESEND_API_KEY = process.env.RESEND_API_KEY;
        const RESEND_FROM_EMAIL = process.env.RESEND_FROM_EMAIL;
        if (!RESEND_API_KEY) {
            throw new Error("RESEND_API_KEY is not set in environment variables");
        }

        const jobData = await state.get(`job:${jobId}`); // get all data

        // update status to in-progress
        await state.set(`job:${jobId}`, {
        ...jobData,
        status: "sending_email",
        });


        const emailText = generateEmailText(channelName, improvedTitles);


        // sending email via Resend
        const response = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${RESEND_API_KEY}`,
            },
            body: JSON.stringify({
                from: RESEND_FROM_EMAIL,
                to: ["mu.pqr.123@gmail.com"],
                subject: `[NEW] Improved Video Titles - MOTIA | ${channelName}`,
                text: emailText,
            }),
        });


        if(!response.ok){
        const errorData = await response.json();
        throw new Error(`RESEND API error: ${errorData.error?.message} || 'unknown EMAIL error'`);
    }

    const emailResult = await response.json();
    logger.info("Email sent successfully!!", { jobId, emailId: emailResult.id });

    // update job state & emit
    await state.set(`job:${jobId}`, {
      ...jobData,
      status: "email_sent & completed",
      emailId: emailResult.id,
      completedAt: new Date().toISOString(),
    });

    await emit({
      topic: "yt.email.sent",
      data: {
        jobId,
        email,
        emailId: emailResult.id,
      },
    });

    
    } catch (error: any) {

    logger.error("Error in Sending Email handler", { error: error.message });

    if (!jobId) {
      logger.error("Missing jobId, cannot send error notification");
      return;
    }

    const jobData = await state.get(`job:${jobId}`);
    
    await state.set(`job:${jobId}`, {
      ...jobData,
      status: "failed",
      error: error.message,
    });
  }
}



function generateEmailText(channelName: string, titles: ImprovedTitle[]): string {
    let text = `Youtube Titile Doctor - Improved Titles for Channel: ${channelName}\n\n`;

    text += `${"=".repeat(60)}\n\n`;


    titles.forEach((title, index) => {
        text += `Video ${index + 1}:\n`;
        text += `---------------------\n`;
        text += `   Original: ${title.original}\n`;
        text += `   Improved: ${title.improved}\n`;
        text += `   Why ?: ${title.rational}\n`;
        text += `   Watch: ${title.url}\n\n`;

    });

    text += `${"=".repeat(60)}\n\n`;
    text += `Powered by Motia.dev\n`;

    return text;
}