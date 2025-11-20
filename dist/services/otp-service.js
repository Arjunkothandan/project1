export class OTPService {
    otpStore = new Map();
    OTP_EXPIRY_MINUTES = 10;
    MAX_ATTEMPTS = 3;
    generateOTP() {
        return Math.floor(100000 + Math.random() * 900000).toString();
    }
    async sendOTP(phone) {
        try {
            // Clean expired OTPs first
            this.cleanExpiredOTPs();
            const otp = this.generateOTP();
            const expiry = new Date(Date.now() + this.OTP_EXPIRY_MINUTES * 60 * 1000);
            this.otpStore.set(phone, {
                phone,
                otp,
                expiry,
                attempts: 0
            });
            // In production, integrate with SMS gateway (Twilio, AWS SNS, etc.)
            console.log(`📱 OTP for ${phone}: ${otp} (expires in ${this.OTP_EXPIRY_MINUTES} minutes)`);
            // Simulate SMS sending delay
            await new Promise(resolve => setTimeout(resolve, 1000));
            return {
                success: true,
                message: `OTP sent to ${phone}. Valid for ${this.OTP_EXPIRY_MINUTES} minutes.`
            };
        }
        catch (error) {
            console.error('Error sending OTP:', error);
            return {
                success: false,
                message: 'Failed to send OTP. Please try again.'
            };
        }
    }
    verifyOTP(phone, inputOTP) {
        const otpData = this.otpStore.get(phone);
        if (!otpData) {
            return {
                success: false,
                message: 'No OTP found for this phone number. Please request a new OTP.'
            };
        }
        if (new Date() > otpData.expiry) {
            this.otpStore.delete(phone);
            return {
                success: false,
                message: 'OTP has expired. Please request a new OTP.'
            };
        }
        if (otpData.attempts >= this.MAX_ATTEMPTS) {
            this.otpStore.delete(phone);
            return {
                success: false,
                message: 'Maximum attempts exceeded. Please request a new OTP.'
            };
        }
        otpData.attempts++;
        if (otpData.otp !== inputOTP) {
            return {
                success: false,
                message: `Invalid OTP. ${this.MAX_ATTEMPTS - otpData.attempts} attempts remaining.`
            };
        }
        // OTP verified successfully, remove from store
        this.otpStore.delete(phone);
        return {
            success: true,
            message: 'OTP verified successfully.'
        };
    }
    cleanExpiredOTPs() {
        const now = new Date();
        for (const [phone, data] of this.otpStore.entries()) {
            if (now > data.expiry) {
                this.otpStore.delete(phone);
            }
        }
    }
    // Get current OTP for testing/demo purposes
    getCurrentOTP(phone) {
        const otpData = this.otpStore.get(phone);
        return otpData && new Date() <= otpData.expiry ? otpData.otp : null;
    }
}
