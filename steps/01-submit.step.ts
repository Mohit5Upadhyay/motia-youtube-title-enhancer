import { ApiRouteConfig, Handlers} from 'motia'


// Step 1: We are accepting Channel name and email - to start workflow

export const config: ApiRouteConfig = {
    name: 'SubmitChannel',
    type: 'api',
    path: '/submit',
    method: 'POST',
    emits: ['yt.submit']
};



interface SubmitRequest {
    channel: string;
    email: string;
}



export const handler = async (req: any, {emit, logger, state}:any) => {
    try {
        logger.info('Received SubmitChannel request', {body: req.body});

        // expecting channel name and email in the body
        const {channel, email} = req.body as SubmitRequest;



        if (!channel || !email) {
            return {
                status: 400,
                body: {
                    error: 'Channel and email are required'
                }
            }
        }


        // validate
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            return {
                status: 400,
                body: {
                    error: 'Invalid email format'
                }
            }
        }


        // Job ID creation - for state management

        const jobId = `job-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;


        // Queue the job for processing - seting state and emitting event
        await state.set(`job:${jobId}`, {
            jobId,
            channel,
            email,
            status: 'queued',
            createdAt: new Date().toISOString()
        });


        logger.info('Job created', {jobId, channel, email});


        // emit event to trigger next step - pub sub model
        await emit({
            topic: 'yt.submit',
            data: {
                jobId,
                channel,
                email
            }
        })


        return {
            status: 202,
            body: {
                success: true,
                message: 'Channel submission received and queued for processing and you will be notified via email once done. for your yt videos',
                jobId
            }
        }

        
    } catch (error: any) {
        logger.error('Error in SubmitChannel handler:', {error: error.message});
        return {
            status: 500,
            body: {error: 'Internal Server Error'}
        }
    }

}