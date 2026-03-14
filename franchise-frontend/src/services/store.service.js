import axiosClient from './axiosClient';

const storeService = {
    getAllStores: () => {
        return axiosClient.get('/stores');
    },
    createStore: (storeData) => {
        return axiosClient.post('/stores', storeData);
    },
    // THÊM HÀM NÀY: Đổi trạng thái cửa hàng
    updateStatus: (id, status) => {
        return axiosClient.put(`/stores/${id}/status`, { status });
    },

    updateStore: (id, data) => {
        return axiosClient.put(`/stores/${id}`, data);
    },
};

export default storeService;