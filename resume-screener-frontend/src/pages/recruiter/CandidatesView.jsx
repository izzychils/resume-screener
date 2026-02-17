import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Zap, List, Trophy, FlaskConical, CheckSquare, Square, RefreshCw } from 'lucide-react';
import { getJobById, getCandidatesByJob, matchCandidates, analyseResumes, getBatchStatus } from '../../services/api';
import DashboardLayout from '../../components/layout/DashboardLayout';
import CandidateList from '../../components/candidates/CandidateList';
import CandidateDetails from '../../components/candidates/CandidateDetails';
import MatchLeaderboard from '../../components/candidates/MatchLeaderboard';
import Charts from '../../components/analytics/Charts';
import Button from '../../components/common/Button';
import Loading from '../../components/common/Loading';
import Modal from '../../components/common/Modal';
import Badge from '../../components/common/Badge';
import { showToast } from '../../components/common/Toast';

const CandidatesView = () => {
    const { jobId } = useParams();
    const navigate = useNavigate();
    const [job, setJob] = useState(null);
    const [candidates, setCandidates] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [selectedCandidate, setSelectedCandidate] = useState(null);
    const [matchResults, setMatchResults] = useState(null);
    const [isMatching, setIsMatching] = useState(false);
    const [viewMode, setViewMode] = useState('list'); // 'list' or 'leaderboard'

    // Analyse state
    const [selectedAppIds, setSelectedAppIds] = useState(new Set());
    const [isAnalysing, setIsAnalysing] = useState(false);
    const [analysisBatchId, setAnalysisBatchId] = useState(null);
    const pollingRef = useRef(null);

    const fetchData = async () => {
        try {
            const [jobData, candidatesData] = await Promise.all([
                getJobById(jobId),
                getCandidatesByJob(jobId),
            ]);
            setJob(jobData);
            const sorted = candidatesData.sort(
                (a, b) => (b.score_breakdown?.total_score || 0) - (a.score_breakdown?.total_score || 0)
            );
            setCandidates(sorted);
        } catch (err) {
            console.error(err);
            showToast.error('Failed to load candidates');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
        return () => {
            if (pollingRef.current) clearInterval(pollingRef.current);
        };
    }, [jobId]);

    // --- Analyse logic ---
    const pendingCandidates = candidates.filter(
        (c) => c.application_status === 'pending' || c.application_status === 'failed' || c.application_status === 'error'
    );
    const processedCount = candidates.filter((c) => c.application_status === 'processed').length;

    const toggleSelect = (appId) => {
        setSelectedAppIds((prev) => {
            const next = new Set(prev);
            if (next.has(appId)) next.delete(appId);
            else next.add(appId);
            return next;
        });
    };

    const selectAllPending = () => {
        const ids = pendingCandidates.map((c) => c.application_id).filter(Boolean);
        setSelectedAppIds(new Set(ids));
    };

    const deselectAll = () => setSelectedAppIds(new Set());

    const handleAnalyse = async () => {
        const ids = Array.from(selectedAppIds);
        if (ids.length === 0 && pendingCandidates.length === 0) {
            showToast.error('No pending resumes to analyse');
            return;
        }

        setIsAnalysing(true);
        try {
            const result = await analyseResumes(jobId, ids);
            showToast.success(result.message);
            setAnalysisBatchId(result.batch_id);
            setSelectedAppIds(new Set());

            // Start polling for completion
            if (result.batch_id && result.queued > 0) {
                startPolling(result.batch_id);
            }
        } catch (err) {
            showToast.error(err.message || 'Failed to start analysis');
        } finally {
            setIsAnalysing(false);
        }
    };

    const startPolling = (batchId) => {
        const poll = async () => {
            try {
                const status = await getBatchStatus(batchId);
                if (status.pending === 0) {
                    clearInterval(pollingRef.current);
                    pollingRef.current = null;
                    showToast.success('Analysis complete!');
                    // Refresh data
                    fetchData();
                }
            } catch (err) {
                console.error('Polling error:', err);
            }
        };
        pollingRef.current = setInterval(poll, 4000);
        // Also poll immediately after a short delay
        setTimeout(poll, 2000);
    };

    // --- Match logic ---
    const handleRunMatch = async () => {
        setIsMatching(true);
        try {
            const results = await matchCandidates(jobId);
            setMatchResults(results);
            setViewMode('leaderboard');
            showToast.success(`Matched ${results.length} candidates!`);
            // Refresh data to pick up persisted scores
            fetchData();
        } catch (err) {
            console.error(err);
            showToast.error('Failed to run AI matching');
        } finally {
            setIsMatching(false);
        }
    };

    // Build a name lookup map from candidates
    const candidateMap = {};
    candidates.forEach((c) => {
        candidateMap[c.$id || c.id] = c.name || c.email || 'Unknown';
    });

    const handleLeaderboardSelect = (candidateId) => {
        const found = candidates.find((c) => (c.$id || c.id) === candidateId);
        if (found) setSelectedCandidate(found);
    };

    if (isLoading) return <DashboardLayout><Loading text="Loading candidates..." /></DashboardLayout>;

    return (
        <DashboardLayout>
            <Button variant="ghost" icon={ArrowLeft} onClick={() => navigate('/recruiter/jobs')} className="mb-6">
                Back to Jobs
            </Button>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-6 gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                        {job?.title || 'Job'} — Candidates
                    </h1>
                    <p className="text-gray-600 dark:text-gray-400 mt-1">
                        {candidates.length} candidate{candidates.length !== 1 ? 's' : ''} •{' '}
                        <span className="text-green-600 dark:text-green-400">{processedCount} analysed</span> •{' '}
                        <span className="text-yellow-600 dark:text-yellow-400">{pendingCandidates.length} pending</span>
                    </p>
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                    {/* View Toggle */}
                    {matchResults && (
                        <div className="flex items-center bg-gray-100 dark:bg-dark-700 rounded-lg p-1">
                            <button
                                onClick={() => setViewMode('list')}
                                className={`flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md transition-all ${viewMode === 'list'
                                    ? 'bg-white dark:bg-dark-600 shadow text-gray-900 dark:text-white'
                                    : 'text-gray-500 dark:text-gray-400'
                                    }`}
                            >
                                <List className="w-4 h-4" /> List
                            </button>
                            <button
                                onClick={() => setViewMode('leaderboard')}
                                className={`flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md transition-all ${viewMode === 'leaderboard'
                                    ? 'bg-white dark:bg-dark-600 shadow text-gray-900 dark:text-white'
                                    : 'text-gray-500 dark:text-gray-400'
                                    }`}
                            >
                                <Trophy className="w-4 h-4" /> Leaderboard
                            </button>
                        </div>
                    )}

                    {/* Analyse Button */}
                    <Button
                        icon={FlaskConical}
                        variant="secondary"
                        onClick={handleAnalyse}
                        isLoading={isAnalysing}
                        disabled={pendingCandidates.length === 0 && selectedAppIds.size === 0}
                    >
                        {isAnalysing
                            ? 'Analysing...'
                            : selectedAppIds.size > 0
                                ? `Analyse ${selectedAppIds.size} Selected`
                                : `Analyse All Pending (${pendingCandidates.length})`}
                    </Button>

                    {/* AI Match Button */}
                    <Button
                        icon={Zap}
                        variant="primary"
                        onClick={handleRunMatch}
                        isLoading={isMatching}
                        disabled={processedCount === 0}
                        className="shadow-lg shadow-primary-600/20"
                    >
                        {isMatching ? 'Matching...' : 'Run AI Match'}
                    </Button>
                </div>
            </div>

            {/* Selection toolbar */}
            {pendingCandidates.length > 0 && viewMode === 'list' && (
                <div className="flex items-center gap-3 mb-4 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg">
                    <FlaskConical className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    <span className="text-sm text-amber-800 dark:text-amber-300">
                        {pendingCandidates.length} resume{pendingCandidates.length !== 1 ? 's' : ''} pending analysis.
                        Select specific ones or analyse all at once.
                    </span>
                    <div className="ml-auto flex items-center gap-2">
                        <Button variant="ghost" size="sm" onClick={selectAllPending}>
                            Select All Pending
                        </Button>
                        {selectedAppIds.size > 0 && (
                            <Button variant="ghost" size="sm" onClick={deselectAll}>
                                Clear
                            </Button>
                        )}
                    </div>
                </div>
            )}

            {/* Polling indicator */}
            {pollingRef.current && (
                <div className="flex items-center gap-2 mb-4 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                    <RefreshCw className="w-4 h-4 text-blue-600 dark:text-blue-400 animate-spin" />
                    <span className="text-sm text-blue-800 dark:text-blue-300">
                        Analysis in progress... Results will refresh automatically.
                    </span>
                </div>
            )}

            {/* Charts */}
            {viewMode === 'list' && candidates.length > 0 && (
                <div className="mb-8">
                    <Charts candidates={candidates} />
                </div>
            )}

            {/* Leaderboard View */}
            {viewMode === 'leaderboard' && matchResults && (
                <div className="mb-8">
                    <MatchLeaderboard
                        results={matchResults}
                        onSelectCandidate={handleLeaderboardSelect}
                        candidateMap={candidateMap}
                    />
                </div>
            )}

            {/* List View with selection checkboxes */}
            {viewMode === 'list' && (
                <div className="space-y-2">
                    {candidates.length === 0 ? (
                        <div className="text-center py-12 text-gray-500 dark:text-gray-400">
                            No candidates have applied yet.
                        </div>
                    ) : (
                        candidates.map((c) => {
                            const appId = c.application_id;
                            const isPending = c.application_status === 'pending' || c.application_status === 'failed' || c.application_status === 'error';
                            const isSelected = selectedAppIds.has(appId);
                            return (
                                <div
                                    key={c.$id || c.id || appId}
                                    className="flex items-center gap-3 p-4 bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-700 rounded-xl hover:shadow-md transition-all cursor-pointer"
                                >
                                    {/* Selection checkbox for pending items */}
                                    {isPending && (
                                        <button
                                            onClick={(e) => { e.stopPropagation(); toggleSelect(appId); }}
                                            className="flex-shrink-0 text-gray-400 hover:text-primary-500 transition-colors"
                                        >
                                            {isSelected
                                                ? <CheckSquare className="w-5 h-5 text-primary-500" />
                                                : <Square className="w-5 h-5" />}
                                        </button>
                                    )}
                                    {!isPending && <div className="w-5 flex-shrink-0" />}

                                    {/* Candidate info */}
                                    <div
                                        className="flex-1 min-w-0"
                                        onClick={() => setSelectedCandidate(c)}
                                    >
                                        <div className="flex items-center gap-2">
                                            <h3 className="font-semibold text-gray-900 dark:text-white truncate">
                                                {c.name || c.email || 'Unknown'}
                                            </h3>
                                            <Badge
                                                variant={
                                                    c.application_status === 'processed' ? 'success'
                                                        : c.application_status === 'processing' ? 'info'
                                                            : c.application_status === 'failed' || c.application_status === 'error' ? 'danger'
                                                                : 'warning'
                                                }
                                            >
                                                {c.application_status || 'pending'}
                                            </Badge>
                                        </div>
                                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5 truncate">
                                            {c.email} {c.skills?.length > 0 && `• ${c.skills.slice(0, 3).join(', ')}`}
                                        </p>
                                    </div>

                                    {/* Match score */}
                                    {c.match_score != null && (
                                        <div className="flex-shrink-0 text-right">
                                            <p className="text-lg font-bold text-primary-600 dark:text-primary-400">
                                                {Math.round(c.match_score * 100)}%
                                            </p>
                                            <p className="text-xs text-gray-500">match</p>
                                        </div>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>
            )}

            {/* Candidate Detail Modal */}
            <Modal
                isOpen={!!selectedCandidate}
                onClose={() => setSelectedCandidate(null)}
                title="Candidate Details"
                size="xl"
            >
                <CandidateDetails
                    candidate={selectedCandidate}
                    jobRequirements={job?.requirements}
                    onClose={() => setSelectedCandidate(null)}
                />
            </Modal>
        </DashboardLayout>
    );
};

export default CandidatesView;
