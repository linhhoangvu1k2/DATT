import axiosClient from './axiosClient';

const contractService = {
    getAllContracts: () => {
        return axiosClient.get('/contracts');
    },
    
    createContract: (contractData) => {
        return axiosClient.post('/contracts', contractData);
    },

    updateStatus: (id, status) => {
        return axiosClient.put(`/contracts/${id}/status`, { status });
    },

    // MỚI: Sửa hợp đồng (dành cho Draft)
    updateContract: (id, data) => {
        return axiosClient.put(`/contracts/${id}`, data);
    },

    // MỚI: Xóa hợp đồng (dành cho Draft)
    deleteContract: (id) => {
        return axiosClient.delete(`/contracts/${id}`);
    }
};

export default contractService;