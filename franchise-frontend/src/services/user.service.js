import axiosClient from './axiosClient';

const userService = {
    getAllUsers: () => {
        return axiosClient.get('/users');
    },
    createUser: (data) => {
        return axiosClient.post('/users', data);
    },
    updateStatus: (id, status) => {
        return axiosClient.put(`/users/${id}/status`, { status });
    }
};

export default userService;