/** Dữ liệu mẫu: danh mục, bộ thông số, thương hiệu */
import type { SpecType } from "../../src/lib/constants";

export type SpecSeed = {
  key: string;
  label: string;
  type: SpecType;
  unit?: string;
  options?: string[];
  filterable?: boolean;
  comparable?: boolean;
};

export type RootCategorySeed = {
  key: CategoryKey;
  name: string;
  slug: string;
  icon: string;
  placeholder: string;
  children: { name: string; slug: string }[];
  specGroups: { name: string; specs: SpecSeed[] }[];
};

export type CategoryKey = "phone" | "laptop" | "tablet" | "watch" | "headphone" | "accessory";

export const CATEGORIES: RootCategorySeed[] = [
  {
    key: "phone",
    name: "Điện thoại",
    slug: "dien-thoai",
    icon: "smartphone",
    placeholder: "/images/placeholders/phone.svg",
    children: [
      { name: "Điện thoại gập", slug: "dien-thoai-gap" },
      { name: "Điện thoại phổ thông", slug: "dien-thoai-pho-thong" },
    ],
    specGroups: [
      {
        name: "Màn hình",
        specs: [
          { key: "screen_size", label: "Kích thước màn hình", type: "NUMBER", unit: "inch", filterable: true },
          { key: "screen_tech", label: "Công nghệ màn hình", type: "SELECT", options: ["OLED", "AMOLED", "Dynamic AMOLED 2X", "LCD"] },
          { key: "refresh_rate", label: "Tần số quét", type: "NUMBER", unit: "Hz", filterable: true },
        ],
      },
      {
        name: "Hiệu năng",
        specs: [
          { key: "chipset", label: "Chip xử lý", type: "TEXT" },
          { key: "ram", label: "RAM", type: "NUMBER", unit: "GB", filterable: true },
        ],
      },
      {
        name: "Camera",
        specs: [
          { key: "rear_camera", label: "Camera sau", type: "TEXT" },
          { key: "front_camera", label: "Camera trước", type: "TEXT" },
        ],
      },
      {
        name: "Pin & sạc",
        specs: [
          { key: "battery", label: "Dung lượng pin", type: "NUMBER", unit: "mAh" },
          { key: "charging", label: "Sạc nhanh", type: "NUMBER", unit: "W" },
        ],
      },
      {
        name: "Thông tin chung",
        specs: [
          { key: "os", label: "Hệ điều hành", type: "SELECT", options: ["iOS", "Android"], filterable: true },
          { key: "nfc", label: "NFC", type: "BOOLEAN", filterable: true },
          { key: "weight", label: "Trọng lượng", type: "NUMBER", unit: "g" },
        ],
      },
    ],
  },
  {
    key: "laptop",
    name: "Laptop",
    slug: "laptop",
    icon: "laptop",
    placeholder: "/images/placeholders/laptop.svg",
    children: [
      { name: "Laptop văn phòng", slug: "laptop-van-phong" },
      { name: "Laptop gaming", slug: "laptop-gaming" },
      { name: "MacBook", slug: "macbook" },
    ],
    specGroups: [
      {
        name: "Hiệu năng",
        specs: [
          {
            key: "cpu",
            label: "CPU",
            type: "SELECT",
            options: ["Intel Core i5", "Intel Core i7", "Intel Core Ultra 5", "Intel Core Ultra 7", "AMD Ryzen 5", "AMD Ryzen 7", "Apple M4", "Apple M4 Pro"],
            filterable: true,
          },
          { key: "ram", label: "RAM", type: "NUMBER", unit: "GB", filterable: true },
          { key: "gpu", label: "Card đồ họa", type: "TEXT" },
        ],
      },
      {
        name: "Lưu trữ",
        specs: [{ key: "storage", label: "Ổ cứng SSD", type: "NUMBER", unit: "GB", filterable: true }],
      },
      {
        name: "Màn hình",
        specs: [
          { key: "screen_size", label: "Kích thước màn hình", type: "NUMBER", unit: "inch", filterable: true },
          { key: "resolution", label: "Độ phân giải", type: "SELECT", options: ["Full HD", "2K", "2.2K", "2.5K", "2.8K", "Retina"] },
          { key: "refresh_rate", label: "Tần số quét", type: "NUMBER", unit: "Hz", filterable: true },
        ],
      },
      {
        name: "Thông tin chung",
        specs: [
          { key: "battery", label: "Pin", type: "NUMBER", unit: "Wh" },
          { key: "weight", label: "Trọng lượng", type: "NUMBER", unit: "kg" },
          { key: "os", label: "Hệ điều hành", type: "SELECT", options: ["Windows 11", "macOS"], filterable: true },
        ],
      },
    ],
  },
  {
    key: "tablet",
    name: "Máy tính bảng",
    slug: "may-tinh-bang",
    icon: "tablet",
    placeholder: "/images/placeholders/tablet.svg",
    children: [],
    specGroups: [
      {
        name: "Màn hình",
        specs: [
          { key: "screen_size", label: "Kích thước màn hình", type: "NUMBER", unit: "inch", filterable: true },
          { key: "refresh_rate", label: "Tần số quét", type: "NUMBER", unit: "Hz" },
        ],
      },
      {
        name: "Hiệu năng",
        specs: [
          { key: "chipset", label: "Chip xử lý", type: "TEXT" },
          { key: "ram", label: "RAM", type: "NUMBER", unit: "GB", filterable: true },
        ],
      },
      {
        name: "Thông tin chung",
        specs: [
          { key: "battery", label: "Dung lượng pin", type: "NUMBER", unit: "mAh" },
          { key: "os", label: "Hệ điều hành", type: "SELECT", options: ["iPadOS", "Android", "HyperOS"], filterable: true },
          { key: "pen_support", label: "Hỗ trợ bút", type: "BOOLEAN", filterable: true },
        ],
      },
    ],
  },
  {
    key: "watch",
    name: "Đồng hồ thông minh",
    slug: "dong-ho-thong-minh",
    icon: "watch",
    placeholder: "/images/placeholders/watch.svg",
    children: [],
    specGroups: [
      {
        name: "Thiết kế",
        specs: [
          { key: "case_material", label: "Chất liệu vỏ", type: "TEXT" },
          { key: "water_resistance", label: "Chống nước", type: "TEXT" },
        ],
      },
      {
        name: "Tính năng",
        specs: [
          { key: "gps", label: "GPS", type: "BOOLEAN", filterable: true },
          { key: "esim", label: "eSIM", type: "BOOLEAN", filterable: true },
          { key: "battery_life", label: "Thời lượng pin", type: "NUMBER", unit: "ngày" },
          { key: "os", label: "Hệ điều hành", type: "SELECT", options: ["watchOS", "Wear OS", "HarmonyOS", "HyperOS"], filterable: true },
        ],
      },
    ],
  },
  {
    key: "headphone",
    name: "Tai nghe",
    slug: "tai-nghe",
    icon: "headphones",
    placeholder: "/images/placeholders/headphone.svg",
    children: [
      { name: "Tai nghe True Wireless", slug: "tai-nghe-true-wireless" },
      { name: "Tai nghe chụp tai", slug: "tai-nghe-chup-tai" },
    ],
    specGroups: [
      {
        name: "Thông tin chung",
        specs: [
          { key: "form_factor", label: "Kiểu tai nghe", type: "SELECT", options: ["True Wireless", "Chụp tai", "Nhét tai có dây"], filterable: true },
          { key: "anc", label: "Chống ồn chủ động (ANC)", type: "BOOLEAN", filterable: true },
          { key: "battery_life", label: "Thời lượng pin (kèm hộp sạc)", type: "NUMBER", unit: "giờ" },
          { key: "bluetooth", label: "Bluetooth", type: "SELECT", options: ["5.3", "5.4", "5.0"] },
        ],
      },
    ],
  },
  {
    key: "accessory",
    name: "Phụ kiện",
    slug: "phu-kien",
    icon: "plug",
    placeholder: "/images/placeholders/accessory.svg",
    children: [
      { name: "Sạc & cáp", slug: "sac-cap" },
      { name: "Ốp lưng", slug: "op-lung" },
      { name: "Sạc dự phòng", slug: "sac-du-phong" },
      { name: "Chuột & bàn phím", slug: "chuot-ban-phim" },
    ],
    specGroups: [
      {
        name: "Thông tin chung",
        specs: [
          { key: "connector", label: "Cổng kết nối", type: "SELECT", options: ["USB-C", "Lightning", "MagSafe", "Bluetooth", "USB-A"], filterable: true },
          { key: "power", label: "Công suất", type: "NUMBER", unit: "W", filterable: true },
          { key: "compatibility", label: "Tương thích", type: "TEXT" },
        ],
      },
    ],
  },
];

export const BRANDS: { name: string; code: string }[] = [
  { name: "Apple", code: "APL" },
  { name: "Samsung", code: "SS" },
  { name: "Xiaomi", code: "XM" },
  { name: "OPPO", code: "OP" },
  { name: "vivo", code: "VV" },
  { name: "Google", code: "GG" },
  { name: "Dell", code: "DL" },
  { name: "HP", code: "HP" },
  { name: "Asus", code: "AS" },
  { name: "Lenovo", code: "LN" },
  { name: "Acer", code: "AC" },
  { name: "MSI", code: "MSI" },
  { name: "Sony", code: "SN" },
  { name: "JBL", code: "JBL" },
  { name: "Huawei", code: "HW" },
  { name: "Anker", code: "AK" },
  { name: "Logitech", code: "LG" },
  { name: "Ugreen", code: "UG" },
];
