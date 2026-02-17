import { create } from 'zustand';
import { getCandidatesByJob, getCandidateById, updateCandidateStatus as apiUpdateStatus } from '../services/api';

const useCandidateStore = create((set, get) => ({
    candidates: [],
    selectedCandidate: null,
    isLoading: false,
    error: null,

    fetchCandidates: async (jobId) => {
        set({ isLoading: true, error: null });
        try {
            const candidates = await getCandidatesByJob(jobId);
            // Sort by total score descending
            const sorted = candidates.sort(
                (a, b) => (b.score_breakdown?.total_score || 0) - (a.score_breakdown?.total_score || 0)
            );
            set({ candidates: sorted, isLoading: false });
            return sorted;
        } catch (error) {
            set({ error: error.message, isLoading: false });
            return [];
        }
    },

    fetchCandidateById: async (candidateId) => {
        set({ isLoading: true, error: null });
        try {
            const candidate = await getCandidateById(candidateId);
            set({ selectedCandidate: candidate, isLoading: false });
            return candidate;
        } catch (error) {
            set({ error: error.message, isLoading: false });
            return null;
        }
    },

    updateCandidateStatus: async (candidateId, status) => {
        try {
            const updated = await apiUpdateStatus(candidateId, { status });
            set((state) => ({
                candidates: state.candidates.map((c) =>
                    c.id === candidateId ? { ...c, status } : c
                ),
            }));
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    },

    setSelectedCandidate: (candidate) => set({ selectedCandidate: candidate }),
    clearCandidates: () => set({ candidates: [], selectedCandidate: null }),
    clearError: () => set({ error: null }),
}));

export default useCandidateStore;
