/**
 * 每次初始化数据库都会写入的内置账号。
 *
 * 初始化脚本、管理员脚本和启动器自检共用这里的定义，避免新库与旧库
 * 对默认账号的角色或密码产生不同理解。
 */
const DEFAULT_ADMIN_ACCOUNT = Object.freeze({
  username: "sysadmin",
  password: "Admin@123456",
  role: "admin",
});

const DEFAULT_USER_ACCOUNT = Object.freeze({
  username: "admin",
  password: "123456",
  role: "user",
});

const DEFAULT_ACCOUNTS = Object.freeze([
  DEFAULT_ADMIN_ACCOUNT,
  DEFAULT_USER_ACCOUNT,
]);

module.exports = {
  DEFAULT_ADMIN_ACCOUNT,
  DEFAULT_USER_ACCOUNT,
  DEFAULT_ACCOUNTS,
};
