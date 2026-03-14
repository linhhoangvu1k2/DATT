import axiosClient from './axiosClient';

const dashboardService = {
    getSummary: (month) => {
        // month định dạng YYYY-MM (vd: '2026-02')
        const url = month ? `/dashboard/summary?month=${month}` : '/dashboard/summary';
        return axiosClient.get(url);
    },
    
    getTopStores: (month) => {
        const url = month ? `/dashboard/top-stores?month=${month}` : '/dashboard/top-stores';
        return axiosClient.get(url);
    },

    // THÊM HÀM NÀY: Truy quét báo cáo thiếu
    getMissingReports: (date) => {
        // Nếu không truyền date, Backend sẽ tự động lấy ngày hôm qua
        const query = date ? `?date=${date}` : '';
        return axiosClient.get(`/dashboard/missing-reports${query}`);
    },

    // THÊM HÀM NÀY
    sendReminder: (data) => {
        return axiosClient.post('/dashboard/remind', data);
    },

    getDetailedMissingReports: () => {
        return axiosClient.get('/dashboard/detailed-missing');
    },
};

export default dashboardService;