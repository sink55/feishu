/**
 * 权限管理工具 - 企业级权限控制系统
 */

export interface Permission {
  id: string;
  name: string;
  description: string;
  required: boolean;
  sensitive: boolean;
  category: 'storage' | 'network' | 'ui' | 'system' | 'user_data';
}

export interface PermissionCheck {
  permission: string;
  granted: boolean;
  timestamp: number;
  context?: string;
}

export interface SecurityContext {
  userId?: string;
  sessionId: string;
  timestamp: number;
  userAgent: string;
  origin: string;
  permissions: string[];
}

export class PermissionManager {
  // 定义所有可能的权限
  private static readonly AVAILABLE_PERMISSIONS: Record<string, Permission> = {
    'storage.local.read': {
      id: 'storage.local.read',
      name: '本地存储读取',
      description: '读取本地存储的数据',
      required: true,
      sensitive: false,
      category: 'storage'
    },
    'storage.local.write': {
      id: 'storage.local.write',
      name: '本地存储写入',
      description: '写入数据到本地存储',
      required: true,
      sensitive: false,
      category: 'storage'
    },
    'storage.secure.read': {
      id: 'storage.secure.read',
      name: '安全存储读取',
      description: '读取加密存储的敏感数据',
      required: false,
      sensitive: true,
      category: 'storage'
    },
    'storage.secure.write': {
      id: 'storage.secure.write',
      name: '安全存储写入',
      description: '写入敏感数据到加密存储',
      required: false,
      sensitive: true,
      category: 'storage'
    },
    'network.feishu.api': {
      id: 'network.feishu.api',
      name: '飞书API访问',
      description: '访问飞书服务器API',
      required: true,
      sensitive: true,
      category: 'network'
    },
    'network.external.fetch': {
      id: 'network.external.fetch',
      name: '外部网络访问',
      description: '访问外部网站和服务',
      required: false,
      sensitive: false,
      category: 'network'
    },
    'ui.context_menu': {
      id: 'ui.context_menu',
      name: '上下文菜单',
      description: '在网页右键菜单中添加选项',
      required: true,
      sensitive: false,
      category: 'ui'
    },
    'ui.popup': {
      id: 'ui.popup',
      name: '弹窗界面',
      description: '显示扩展弹窗界面',
      required: true,
      sensitive: false,
      category: 'ui'
    },
    'system.tabs.access': {
      id: 'system.tabs.access',
      name: '标签页访问',
      description: '访问和操作浏览器标签页',
      required: true,
      sensitive: true,
      category: 'system'
    },
    'system.bookmarks.read': {
      id: 'system.bookmarks.read',
      name: '书签读取',
      description: '读取浏览器书签',
      required: false,
      sensitive: true,
      category: 'system'
    },
    'user_data.sync': {
      id: 'user_data.sync',
      name: '用户数据同步',
      description: '同步用户数据到云端',
      required: false,
      sensitive: true,
      category: 'user_data'
    },
    'user_data.export': {
      id: 'user_data.export',
      name: '数据导出',
      description: '导出用户数据',
      required: false,
      sensitive: true,
      category: 'user_data'
    }
  };

  // 权限检查历史记录
  private static permissionChecks: PermissionCheck[] = [];
  
  // 当前安全上下文
  private static currentContext: SecurityContext | null = null;

  /**
   * 初始化权限管理器
   */
  static async initialize(): Promise<void> {
    await this.updateSecurityContext();
    await this.loadPermissionHistory();
  }

  /**
   * 更新安全上下文
   */
  private static async updateSecurityContext(): Promise<void> {
    const sessionId = await this.generateSessionId();
    
    this.currentContext = {
      sessionId,
      timestamp: Date.now(),
      userAgent: navigator.userAgent,
      origin: location.origin,
      permissions: await this.getGrantedPermissions()
    };
  }

  /**
   * 生成会话ID
   */
  private static async generateSessionId(): Promise<string> {
    // 尝试从 session storage 获取现有 sessionId
    if (chrome.storage.session) {
      const result = await chrome.storage.session.get('permission_session_id');
      if (result.permission_session_id) {
        return result.permission_session_id;
      }
    }

    // 生成新的会话ID
    const sessionId = crypto.randomUUID();
    
    if (chrome.storage.session) {
      await chrome.storage.session.set({ permission_session_id: sessionId });
    }

    return sessionId;
  }

  /**
   * 检查单个权限
   */
  static async checkPermission(
    permissionId: string, 
    context?: string,
    requireConfirmation: boolean = false
  ): Promise<boolean> {
    const permission = this.AVAILABLE_PERMISSIONS[permissionId];
    
    if (!permission) {
      console.warn(`Unknown permission: ${permissionId}`);
      return false;
    }

    // 记录权限检查
    const check: PermissionCheck = {
      permission: permissionId,
      granted: false,
      timestamp: Date.now(),
      context
    };

    try {
      // 基础权限检查
      const basicCheck = await this.performBasicPermissionCheck(permission);
      
      if (!basicCheck) {
        check.granted = false;
        this.recordPermissionCheck(check);
        return false;
      }

      // 敏感权限需要额外验证
      if (permission.sensitive) {
        const sensitiveCheck = await this.performSensitivePermissionCheck(
          permission, 
          requireConfirmation
        );
        
        if (!sensitiveCheck) {
          check.granted = false;
          this.recordPermissionCheck(check);
          return false;
        }
      }

      // 权限通过
      check.granted = true;
      this.recordPermissionCheck(check);
      
      // 记录成功的权限使用
      await this.logPermissionUsage(permissionId, context);
      
      return true;
    } catch (error) {
      console.error(`Permission check failed for ${permissionId}:`, error);
      check.granted = false;
      this.recordPermissionCheck(check);
      return false;
    }
  }

  /**
   * 批量检查权限
   */
  static async checkPermissions(
    permissionIds: string[], 
    requireAll: boolean = true
  ): Promise<{ [key: string]: boolean }> {
    const results: { [key: string]: boolean } = {};
    
    const checks = permissionIds.map(async (permissionId) => {
      const granted = await this.checkPermission(permissionId);
      results[permissionId] = granted;
      return granted;
    });

    const grantedResults = await Promise.all(checks);
    
    // 如果需要所有权限都通过，检查是否全部通过
    if (requireAll && grantedResults.some(granted => !granted)) {
      // 撤销所有权限（如果需要）
      await this.logSecurityEvent('permission_batch_denied', {
        requested: permissionIds,
        results
      });
    }

    return results;
  }

  /**
   * 执行基础权限检查
   */
  private static async performBasicPermissionCheck(permission: Permission): Promise<boolean> {
    switch (permission.category) {
      case 'storage':
        return await this.checkStoragePermissions(permission);
      
      case 'network':
        return await this.checkNetworkPermissions(permission);
      
      case 'ui':
        return await this.checkUIPermissions(permission);
      
      case 'system':
        return await this.checkSystemPermissions(permission);
      
      case 'user_data':
        return await this.checkUserDataPermissions(permission);
      
      default:
        return false;
    }
  }

  /**
   * 检查存储权限
   */
  private static async checkStoragePermissions(permission: Permission): Promise<boolean> {
    try {
      // 检查 Chrome storage API 是否可用
      if (!chrome.storage) {
        return false;
      }

      // 对于安全存储，检查是否已初始化
      if (permission.id.includes('secure')) {
        // 这里可以添加更多安全存储相关的检查
        return true;
      }

      return true;
    } catch {
      return false;
    }
  }

  /**
   * 检查网络权限
   */
  private static async checkNetworkPermissions(permission: Permission): Promise<boolean> {
    // 检查manifest中是否有相关权限
    const manifest = chrome.runtime.getManifest();
    const permissions = manifest.permissions || [];
    const hostPermissions = manifest.host_permissions || [];
    
    if (permission.id === 'network.feishu.api') {
      // 检查是否有飞书域名的权限
      return hostPermissions.some(host => 
        host.includes('feishu.cn') || 
        host.includes('larksuite.com') ||
        host === '<all_urls>'
      );
    }

    return permissions.includes('activeTab') || hostPermissions.length > 0;
  }

  /**
   * 检查UI权限
   */
  private static async checkUIPermissions(permission: Permission): Promise<boolean> {
    const manifest = chrome.runtime.getManifest();
    const permissions = manifest.permissions || [];
    
    switch (permission.id) {
      case 'ui.context_menu':
        return permissions.includes('contextMenus');
      
      case 'ui.popup':
        return !!manifest.action || !!manifest.browser_action;
      
      default:
        return true;
    }
  }

  /**
   * 检查系统权限
   */
  private static async checkSystemPermissions(permission: Permission): Promise<boolean> {
    const manifest = chrome.runtime.getManifest();
    const permissions = manifest.permissions || [];
    
    switch (permission.id) {
      case 'system.tabs.access':
        return permissions.includes('tabs') || permissions.includes('activeTab');
      
      case 'system.bookmarks.read':
        return permissions.includes('bookmarks');
      
      default:
        return false;
    }
  }

  /**
   * 检查用户数据权限
   */
  private static async checkUserDataPermissions(permission: Permission): Promise<boolean> {
    // 用户数据权限需要用户明确授权
    const userConsent = await this.getUserConsent(permission);
    return userConsent;
  }

  /**
   * 获取用户同意
   */
  private static async getUserConsent(permission: Permission): Promise<boolean> {
    // 检查是否已经有用户同意记录
    const consentKey = `user_consent_${permission.id}`;
    const result = await chrome.storage.local.get(consentKey);
    
    if (result[consentKey]) {
      const consent = result[consentKey];
      // 检查同意是否过期（例如30天）
      const thirtyDaysAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
      if (consent.timestamp > thirtyDaysAgo) {
        return consent.granted;
      }
    }

    // 需要获取新的用户同意（这里简化为自动同意，实际应用中应该显示确认对话框）
    const granted = true; // 实际实现中应该显示用户确认界面
    
    await chrome.storage.local.set({
      [consentKey]: {
        granted,
        timestamp: Date.now(),
        permission: permission.id
      }
    });

    return granted;
  }

  /**
   * 执行敏感权限检查
   */
  private static async performSensitivePermissionCheck(
    permission: Permission,
    requireConfirmation: boolean
  ): Promise<boolean> {
    // 检查频率限制
    if (!await this.checkRateLimit(permission.id)) {
      await this.logSecurityEvent('permission_rate_limit_exceeded', {
        permission: permission.id
      });
      return false;
    }

    // 检查安全上下文
    if (!await this.validateSecurityContext()) {
      await this.logSecurityEvent('invalid_security_context', {
        permission: permission.id
      });
      return false;
    }

    // 如果需要确认，记录但不阻止（简化实现）
    if (requireConfirmation) {
      await this.logSecurityEvent('sensitive_permission_confirmation', {
        permission: permission.id
      });
    }

    return true;
  }

  /**
   * 检查权限使用频率限制
   */
  private static async checkRateLimit(permissionId: string): Promise<boolean> {
    const rateLimitKey = `rate_limit_${permissionId}`;
    const result = await chrome.storage.local.get(rateLimitKey);
    
    const now = Date.now();
    const oneHour = 60 * 60 * 1000;
    const maxUsagePerHour = 100; // 每小时最多使用100次
    
    if (result[rateLimitKey]) {
      const usage = result[rateLimitKey];
      
      // 重置计数器如果超过一小时
      if (now - usage.startTime > oneHour) {
        usage.count = 1;
        usage.startTime = now;
      } else {
        usage.count++;
      }
      
      if (usage.count > maxUsagePerHour) {
        return false;
      }
      
      await chrome.storage.local.set({
        [rateLimitKey]: usage
      });
    } else {
      await chrome.storage.local.set({
        [rateLimitKey]: {
          count: 1,
          startTime: now
        }
      });
    }

    return true;
  }

  /**
   * 验证安全上下文
   */
  private static async validateSecurityContext(): Promise<boolean> {
    if (!this.currentContext) {
      return false;
    }

    // 检查上下文是否过期（例如1小时）
    const oneHour = 60 * 60 * 1000;
    if (Date.now() - this.currentContext.timestamp > oneHour) {
      await this.updateSecurityContext();
    }

    // 检查来源是否合法
    const allowedOrigins = [
      chrome.runtime.getURL(''),
      'chrome-extension://',
    ];

    const isValidOrigin = allowedOrigins.some(origin => 
      this.currentContext!.origin.startsWith(origin)
    );

    return isValidOrigin;
  }

  /**
   * 获取已授权的权限列表
   */
  private static async getGrantedPermissions(): Promise<string[]> {
    const manifest = chrome.runtime.getManifest();
    const permissions = manifest.permissions || [];
    const optionalPermissions = manifest.optional_permissions || [];
    
    return [...permissions, ...optionalPermissions];
  }

  /**
   * 记录权限检查
   */
  private static recordPermissionCheck(check: PermissionCheck): void {
    this.permissionChecks.push(check);
    
    // 保持最多1000条记录
    if (this.permissionChecks.length > 1000) {
      this.permissionChecks = this.permissionChecks.slice(-1000);
    }
  }

  /**
   * 记录权限使用日志
   */
  private static async logPermissionUsage(
    permissionId: string, 
    context?: string
  ): Promise<void> {
    await this.logSecurityEvent('permission_used', {
      permission: permissionId,
      context,
      securityContext: this.currentContext
    });
  }

  /**
   * 记录安全事件
   */
  private static async logSecurityEvent(
    eventType: string, 
    details: Record<string, any>
  ): Promise<void> {
    const event = {
      type: eventType,
      timestamp: Date.now(),
      details,
      sessionId: this.currentContext?.sessionId
    };

    // 获取现有日志
    const logResult = await chrome.storage.local.get('permission_audit_log');
    const logs = logResult.permission_audit_log || [];
    
    // 添加新事件
    logs.push(event);
    
    // 保持最多500条记录
    if (logs.length > 500) {
      logs.splice(0, logs.length - 500);
    }

    await chrome.storage.local.set({
      permission_audit_log: logs
    });
  }

  /**
   * 加载权限历史记录
   */
  private static async loadPermissionHistory(): Promise<void> {
    const result = await chrome.storage.local.get('permission_checks_history');
    this.permissionChecks = result.permission_checks_history || [];
  }

  /**
   * 保存权限历史记录
   */
  static async savePermissionHistory(): Promise<void> {
    await chrome.storage.local.set({
      permission_checks_history: this.permissionChecks
    });
  }

  /**
   * 获取权限统计信息
   */
  static async getPermissionStats(): Promise<{
    totalChecks: number;
    grantedChecks: number;
    deniedChecks: number;
    mostUsedPermissions: Array<{ permission: string; count: number }>;
  }> {
    const totalChecks = this.permissionChecks.length;
    const grantedChecks = this.permissionChecks.filter(c => c.granted).length;
    const deniedChecks = totalChecks - grantedChecks;

    // 统计最常用的权限
    const permissionCounts: { [key: string]: number } = {};
    this.permissionChecks.forEach(check => {
      permissionCounts[check.permission] = (permissionCounts[check.permission] || 0) + 1;
    });

    const mostUsedPermissions = Object.entries(permissionCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([permission, count]) => ({ permission, count }));

    return {
      totalChecks,
      grantedChecks,
      deniedChecks,
      mostUsedPermissions
    };
  }

  /**
   * 获取权限审计日志
   */
  static async getPermissionAuditLog(): Promise<any[]> {
    const result = await chrome.storage.local.get('permission_audit_log');
    return result.permission_audit_log || [];
  }

  /**
   * 清理权限日志
   */
  static async clearPermissionLogs(): Promise<void> {
    await chrome.storage.local.remove(['permission_audit_log', 'permission_checks_history']);
    this.permissionChecks = [];
  }

  /**
   * 获取所有可用权限
   */
  static getAllPermissions(): Permission[] {
    return Object.values(this.AVAILABLE_PERMISSIONS);
  }

  /**
   * 获取权限详情
   */
  static getPermissionDetails(permissionId: string): Permission | null {
    return this.AVAILABLE_PERMISSIONS[permissionId] || null;
  }
}