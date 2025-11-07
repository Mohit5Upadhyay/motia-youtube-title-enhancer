import { EventConfig } from "motia";

// Step 6: We are handling errors across the workflow and updating job status accordingly
export const config: EventConfig = {
  name: "ErrorHandler",
  type: "event",
  subscribes: ["yt.channel.error","yt.videos.error","yt.titles.error"], // based on these event from previous step
  emits: ["yt.error.notified"],  // slack notification emitted ?? may be
};


export const handler = async (eventData: any, { emit, logger, state }: any) => {

    try {
        const data = eventData || {};
        const jobId = data.jobId;
        const channelName = data.channelName;
        const email = data.email;
        const error = data.error;
    
        logger.error("Error Handling notififctaion", { jobId, channelName, email, error });
    
        const RESEND_API_KEY = process.env.RESEND_API_KEY;
        const RESEND_FROM_EMAIL = process.env.RESEND_FROM_EMAIL;
        if (!RESEND_API_KEY) {
            throw new Error("RESEND_API_KEY is not set in environment variables");
        }
    
        const emailText = `Dear User,\n\nWe regret to inform you that an error occurred while processing your request for the YouTube channel "${channelName}".\n\nError Details: ${error}\n\nPlease try again later or contact support if the issue persists.\n\nBest regards,\nMOTIA Team`;
    
    
        // sending email via Resend
            const response = await fetch("https://api.resend.com/emails", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${RESEND_API_KEY}`,
                },
                body: JSON.stringify({
                    from: RESEND_FROM_EMAIL,
                    to: ["mu.pqr.123@gmail.com"], // email add
                    subject: `[URGENT] Error Notification Failed | ${channelName}`,
                    text: emailText,
                }),
            });
    
    
            if(!response.ok){
            const errorData = await response.json();
            throw new Error(`RESEND API error: ${errorData.error?.message} || 'unknown EMAIL error'`);
    
        const emailResult = await response.json();
        logger.info("ERROR FAILED Notified!");
    
        // emit
        await emit({
          topic: "yt.error.notified",
          data: {
            jobId,
            email,
            emailId: emailResult.id,
          },
        });
      }
    } catch (error) {
        logger.error("Error in Error Handler Step");
    }
}


