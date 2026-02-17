import { useState } from 'react';
import { motion } from 'framer-motion';
import { Send } from 'lucide-react';
import Card from '../common/Card';
import Input from '../common/Input';
import Button from '../common/Button';
import ResumeUpload from './ResumeUpload';
import { applyToJob } from '../../services/api';
import fileService from '../../services/fileService';
import { showToast } from '../../components/common/Toast';

const ApplicationForm = ({ job, onSuccess }) => {
    const [file, setFile] = useState(null);
    const [email, setEmail] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState(null);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!file) {
            setError('Please upload your resume');
            return;
        }

        setIsSubmitting(true);
        setError(null);

        try {
            const formData = fileService.createResumeFormData(file, email ? { email } : {});
            const jobId = job.$id || job.id;
            const result = await applyToJob(jobId, formData);
            showToast.success('Application submitted successfully!');
            onSuccess?.(result);
        } catch (err) {
            const message = err.message || 'Failed to submit application';
            setError(message);
            showToast.error(message);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
        >
            <Card className="p-8">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-6">
                    Apply for {job?.title}
                </h2>

                <form onSubmit={handleSubmit} className="space-y-6">
                    <Input
                        label="Email Address (optional)"
                        type="email"
                        placeholder="your@email.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                    />

                    <ResumeUpload
                        onFileSelect={setFile}
                        selectedFile={file}
                        error={error && !file ? error : null}
                    />

                    <Button
                        type="submit"
                        variant="primary"
                        size="lg"
                        fullWidth
                        icon={Send}
                        isLoading={isSubmitting}
                        disabled={!file}
                    >
                        Submit Application
                    </Button>
                </form>
            </Card>
        </motion.div>
    );
};

export default ApplicationForm;
