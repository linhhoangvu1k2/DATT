import axiosClient from './axiosClient';

const authService = {
    login: (email, password) => {
        return axiosClient.post('/auth/login', { email, password });
    },
    
    logout: () => {
        // Xóa thông tin khi đăng xuất
        import('js-cookie').then((Cookies) => {
            Cookies.default.remove('accessToken');
            Cookies.default.remove('userRole');
            window.location.href = '/login';
        });
    }
};

export default authService;