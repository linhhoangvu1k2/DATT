import axios from 'axios';
import Cookies from 'js-cookie';

// Tạo một instance (phiên bản) của Axios với cấu hình mặc định
const axiosClient = axios.create({
    baseURL: 'http://localhost:8000/api/v1', // Trỏ thẳng vào Backend của bạn
    headers: {
        'Content-Type': 'application/json',
    },
});

// INTERCEPTOR REQUEST: Trước khi gửi API đi, tự động nhét Token vào
axiosClient.interceptors.request.use(
    (config) => {
        const token = Cookies.get('accessToken'); // Lấy chìa khóa từ trình duyệt
        if (token) {
            config.headers.Authorization = `Bearer ${token}`; // Đeo thẻ vào cổ
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// INTERCEPTOR RESPONSE: Xử lý dữ liệu trả về hoặc bắt lỗi chung (VD: Token hết hạn)
axiosClient.interceptors.response.use(
    (response) => {
        // Chỉ lấy phần data bên trong, bỏ qua các thông tin HTTP rườm rà
        return response.data;
    },
    (error) => {
        if (error.response?.status === 401 || error.response?.status === 403) {
            // Nếu lỗi 401/403 (Hết token hoặc sai quyền), tự động đá văng ra trang Login
            Cookies.remove('accessToken');
            Cookies.remove('userRole');
            if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
                window.location.href = '/login';
            }
        }
        return Promise.reject(error);
    }
);

export default axiosClient;