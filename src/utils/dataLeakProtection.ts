/**
 * 数据泄露防护工具 - 企业级数据安全防护
 */

import { CryptoUtils } from './crypto';

export interface DataLeakRule {
  id: string;
  name: string;
  pattern: RegExp;
  severity: 'low' | 'medium' | 'high' | 'critical';
  category: 'pii' | 'credential' | 'financial' | 'health' | 'custom';
  description: string;
  enabled: boolean;
}

export interface DataLeakIncident {
  id: string;
  ruleId: string;
  timestamp: number;
  severity: string;
  category: string;
  data: string; // 脱敏后的数据
  context: string;
  resolved: boolean;
  resolvedAt?: number;
  resolvedBy?: string;
}

export interface DataClassification {
  level: 'public' | 'internal' | 'confidential' | 'restricted';
  categories: string[];
  requiresEncryption: boolean;
  requiresAudit: boolean;
  retentionDays?: number;
}

export class DataLeakProtectionManager {
  // 预定义的数据泄露检测规则
  private static readonly DEFAULT_RULES: DataLeakRule[] = [
    {
      id: 'ssn_pattern',
      name: '社会安全号码',
      pattern: /\b\d{3}-\d{2}-\d{4}\b/g,
      severity: 'critical',
      category: 'pii',
      description: '检测美国社会安全号码格式',
      enabled: true
    },
    {
      id: 'credit_card_pattern',
      name: '信用卡号',
      pattern: /\b(?:\d{4}[-\s]?){3}\d{4}\b/g,
      severity: 'critical',
      category: 'financial',
      description: '检测信用卡号码格式',
      enabled: true
    },
    {
      id: 'email_pattern',
      name: '电子邮件地址',
      pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
      severity: 'medium',
      category: 'pii',
      description: '检测电子邮件地址',
      enabled: true
    },
    {
      id: 'phone_pattern',
      name: '电话号码',
      pattern: /\b(?:\+?1[-.\s]?)?(?:\(?[0-9]{3}\)?[-.\s]?)?[0-9]{3}[-.\s]?[0-9]{4}\b/g,
      severity: 'medium',
      category: 'pii',
      description: '检测电话号码格式',
      enabled: true
    },
    {
      id: 'id_card_cn',
      name: '中国身份证号',
      pattern: /\b[1-9]\d{5}(18|19|20)\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\d{3}[\dX]\b/g,
      severity: 'critical',
      category: 'pii',
      description: '检测中国身份证号码',
      enabled: true
    },
    {
      id: 'api_key_pattern',
      name: 'API密钥',
      pattern: /\b[Aa][Pp][Ii][-_]?[Kk][Ee][Yy]\s*[:=]\s*['"]?([A-Za-z0-9+/]{20,}={0,2})['"]?\b/g,
      severity: 'critical',
      category: 'credential',
      description: '检测API密钥',
      enabled: true
    },
    {
      id: 'password_pattern',
      name: '明文密码',
      pattern: /\b[Pp][Aa][Ss][Ss][Ww][Oo][Rr][Dd]\s*[:=]\s*['"]?([^\s'"]{8,})['"]?\b/g,
      severity: 'high',
      category: 'credential',
      description: '检测明文密码',
      enabled: true
    },
    {
      id: 'access_token_pattern',
      name: '访问令牌',
      pattern: /\b[Aa][Cc][Cc][Ee][Ss][Ss][-_]?[Tt][Oo][Kk][Ee][Nn]\s*[:=]\s*['"]?([A-Za-z0-9+/]{20,}={0,2})['"]?\b/g,
      severity: 'critical',
      category: 'credential',
      description: '检测访问令牌',
      enabled: true
    },
    {
      id: 'private_key_pattern',
      name: '私钥',
      pattern: /-----BEGIN\s+(RSA\s+)?PRIVATE\s+KEY-----[\s\S]*?-----END\s+(RSA\s+)?PRIVATE\s+KEY-----/g,
      severity: 'critical',
      category: 'credential',
      description: '检测私钥',
      enabled: true
    },
    {
      id: 'aws_key_pattern',
      name: 'AWS访问密钥',
      pattern: /\b[Aa][Kk][Ii][Aa][A-Z0-9]{16}\b/g,
      severity: 'critical',
      category: 'credential',
      description: '检测AWS访问密钥',
      enabled: true
    }
  ];

  private static incidents: DataLeakIncident[] = [];
  private static rules: DataLeakRule[] = [...this.DEFAULT_RULES];

  /**
   * 初始化数据泄露防护管理器
   */
  static async initialize(): Promise<void> {
    await this.loadCustomRules();
    await this.loadIncidentHistory();
  }

  /**
   * 扫描数据中的潜在泄露
   */
  static async scanForDataLeaks(
    data: string,
    context: string = 'unknown'
  ): Promise<DataLeakIncident[]> {
    const incidents: DataLeakIncident[] = [];

    for (const rule of this.rules) {
      if (!rule.enabled) {
        continue;
      }

      const matches = data.match(rule.pattern);
      if (matches && matches.length > 0) {
        for (const match of matches) {
          const incident: DataLeakIncident = {
            id: crypto.randomUUID(),
            ruleId: rule.id,
            timestamp: Date.now(),
            severity: rule.severity,
            category: rule.category,
            data: CryptoUtils.maskSensitiveData(match, 'partial'),
            context,
            resolved: false
          };

          incidents.push(incident);
          this.incidents.push(incident);

          // 记录安全事件
          await this.logSecurityIncident(incident, rule);

          // 对于严重级别的泄露，立即采取防护措施
          if (rule.severity === 'critical' || rule.severity === 'high') {
            await this.triggerImmediateProtection(incident, rule, match);
          }
        }
      }
    }

    // 保存事件历史
    await this.saveIncidentHistory();

    return incidents;
  }

  /**
   * 批量扫描对象中的数据泄露
   */
  static async scanObjectForDataLeaks(
    obj: any,
    context: string = 'object_scan'
  ): Promise<DataLeakIncident[]> {
    const allIncidents: DataLeakIncident[] = [];
    
    const scanValue = async (value: any, path: string): Promise<void> => {
      if (typeof value === 'string') {
        const incidents = await this.scanForDataLeaks(value, `${context}.${path}`);
        allIncidents.push(...incidents);
      } else if (typeof value === 'object' && value !== null) {
        if (Array.isArray(value)) {
          for (let i = 0; i < value.length; i++) {
            await scanValue(value[i], `${path}[${i}]`);
          }
        } else {
          for (const [key, val] of Object.entries(value)) {
            await scanValue(val, `${path}.${key}`);
          }
        }
      }
    };

    if (typeof obj === 'object' && obj !== null) {
      for (const [key, value] of Object.entries(obj)) {
        await scanValue(value, key);
      }
    } else if (typeof obj === 'string') {
      const incidents = await this.scanForDataLeaks(obj, context);
      allIncidents.push(...incidents);
    }

    return allIncidents;
  }

  /**
   * 清理数据中的敏感信息
   */
  static async sanitizeData(
    data: string,
    options: {
      mode: 'mask' | 'remove' | 'encrypt';
      maskChar?: string;
      encryptionKey?: CryptoKey;
    } = { mode: 'mask' }
  ): Promise<string> {
    let sanitizedData = data;

    for (const rule of this.rules) {
      if (!rule.enabled) {
        continue;
      }

      const matches = sanitizedData.match(rule.pattern);
      if (matches && matches.length > 0) {
        for (const match of matches) {
          let replacement: string;

          switch (options.mode) {
            case 'remove':
              replacement = '[REMOVED]';
              break;
            
            case 'encrypt':
              if (options.encryptionKey) {
                try {
                  replacement = await CryptoUtils.encrypt(match, options.encryptionKey);
                } catch {
                  replacement = CryptoUtils.maskSensitiveData(match, 'full', options.maskChar);
                }
              } else {
                replacement = CryptoUtils.maskSensitiveData(match, 'full', options.maskChar);
              }
              break;
            
            case 'mask':
            default:
              replacement = CryptoUtils.maskSensitiveData(match, 'partial', options.maskChar);
              break;
          }

          sanitizedData = sanitizedData.replace(match, replacement);
        }
      }
    }

    return sanitizedData;
  }

  /**
   * 数据分类
   */
  static classifyData(data: string): DataClassification {
    let level: DataClassification['level'] = 'public';
    const categories: string[] = [];
    let requiresEncryption = false;
    let requiresAudit = false;

    for (const rule of this.rules) {
      if (!rule.enabled) {
        continue;
      }

      if (rule.pattern.test(data)) {
        categories.push(rule.category);

        // 根据匹配的规则提升数据分类级别
        switch (rule.severity) {
          case 'critical':
            level = 'restricted';
            requiresEncryption = true;
            requiresAudit = true;
            break;
          case 'high':
            if (level !== 'restricted') {
              level = 'confidential';
            }
            requiresEncryption = true;
            requiresAudit = true;
            break;
          case 'medium':
            if (level === 'public') {
              level = 'internal';
            }
            requiresAudit = true;
            break;
        }
      }
    }

    // 去重分类
    const uniqueCategories = [...new Set(categories)];

    return {
      level,
      categories: uniqueCategories,
      requiresEncryption,
      requiresAudit,
      retentionDays: level === 'restricted' ? 90 : level === 'confidential' ? 365 : undefined
    };
  }

  /**
   * 立即防护措施
   */
  private static async triggerImmediateProtection(
    incident: DataLeakIncident,
    rule: DataLeakRule,
    originalData: string
  ): Promise<void> {
    // 记录高危事件
    await this.logCriticalSecurityEvent(incident, rule);

    // 清理内存中可能存在的敏感数据
    CryptoUtils.secureMemoryClear(originalData);

    // 如果是在网络传输中检测到，考虑阻断（这里只是记录）
    if (incident.context.includes('network') || incident.context.includes('api')) {
      await this.logSecurityEvent('network_data_leak_detected', {
        incident: incident.id,
        rule: rule.id,
        context: incident.context
      });
    }

    // 如果是存储中检测到，标记需要加密
    if (incident.context.includes('storage')) {
      await this.logSecurityEvent('storage_data_leak_detected', {
        incident: incident.id,
        rule: rule.id,
        context: incident.context,
        recommendation: 'encrypt_sensitive_data'
      });
    }
  }

  /**
   * 添加自定义规则
   */
  static async addCustomRule(rule: Omit<DataLeakRule, 'id'>): Promise<string> {
    const ruleId = crypto.randomUUID();
    const newRule: DataLeakRule = {
      ...rule,
      id: ruleId
    };

    this.rules.push(newRule);
    await this.saveCustomRules();

    await this.logSecurityEvent('custom_rule_added', {
      ruleId,
      name: rule.name,
      severity: rule.severity,
      category: rule.category
    });

    return ruleId;
  }

  /**
   * 更新规则
   */
  static async updateRule(ruleId: string, updates: Partial<DataLeakRule>): Promise<boolean> {
    const ruleIndex = this.rules.findIndex(rule => rule.id === ruleId);
    
    if (ruleIndex === -1) {
      return false;
    }

    this.rules[ruleIndex] = { ...this.rules[ruleIndex], ...updates };
    await this.saveCustomRules();

    await this.logSecurityEvent('rule_updated', {
      ruleId,
      updates
    });

    return true;
  }

  /**
   * 删除规则
   */
  static async deleteRule(ruleId: string): Promise<boolean> {
    const ruleIndex = this.rules.findIndex(rule => rule.id === ruleId);
    
    if (ruleIndex === -1) {
      return false;
    }

    // 不允许删除默认规则
    const isDefaultRule = this.DEFAULT_RULES.some(rule => rule.id === ruleId);
    if (isDefaultRule) {
      return false;
    }

    this.rules.splice(ruleIndex, 1);
    await this.saveCustomRules();

    await this.logSecurityEvent('rule_deleted', {
      ruleId
    });

    return true;
  }

  /**
   * 解决事件
   */
  static async resolveIncident(incidentId: string, resolvedBy: string): Promise<boolean> {
    const incident = this.incidents.find(inc => inc.id === incidentId);
    
    if (!incident) {
      return false;
    }

    incident.resolved = true;
    incident.resolvedAt = Date.now();
    incident.resolvedBy = resolvedBy;

    await this.saveIncidentHistory();

    await this.logSecurityEvent('incident_resolved', {
      incidentId,
      resolvedBy,
      severity: incident.severity,
      category: incident.category
    });

    return true;
  }

  /**
   * 获取事件统计
   */
  static getIncidentStats(): {
    total: number;
    resolved: number;
    unresolved: number;
    bySeverity: { [key: string]: number };
    byCategory: { [key: string]: number };
    recentIncidents: DataLeakIncident[];
  } {
    const total = this.incidents.length;
    const resolved = this.incidents.filter(inc => inc.resolved).length;
    const unresolved = total - resolved;

    const bySeverity: { [key: string]: number } = {};
    const byCategory: { [key: string]: number } = {};

    this.incidents.forEach(incident => {
      bySeverity[incident.severity] = (bySeverity[incident.severity] || 0) + 1;
      byCategory[incident.category] = (byCategory[incident.category] || 0) + 1;
    });

    // 最近24小时的事件
    const twentyFourHoursAgo = Date.now() - (24 * 60 * 60 * 1000);
    const recentIncidents = this.incidents.filter(inc => inc.timestamp > twentyFourHoursAgo);

    return {
      total,
      resolved,
      unresolved,
      bySeverity,
      byCategory,
      recentIncidents
    };
  }

  /**
   * 记录关键安全事件
   */
  private static async logCriticalSecurityEvent(
    incident: DataLeakIncident,
    rule: DataLeakRule
  ): Promise<void> {
    await this.logSecurityEvent('critical_data_leak_detected', {
      incidentId: incident.id,
      ruleId: rule.id,
      ruleName: rule.name,
      severity: incident.severity,
      category: incident.category,
      context: incident.context,
      timestamp: incident.timestamp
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
      details
    };

    const logResult = await chrome.storage.local.get('dlp_security_log');
    const logs = logResult.dlp_security_log || [];
    
    logs.push(event);
    
    if (logs.length > 1000) {
      logs.splice(0, logs.length - 1000);
    }

    await chrome.storage.local.set({
      dlp_security_log: logs
    });
  }

  /**
   * 记录安全事件到审计日志
   */
  private static async logSecurityIncident(
    incident: DataLeakIncident,
    rule: DataLeakRule
  ): Promise<void> {
    await this.logSecurityEvent('data_leak_incident', {
      incidentId: incident.id,
      ruleId: rule.id,
      ruleName: rule.name,
      severity: incident.severity,
      category: incident.category,
      context: incident.context,
      maskedData: incident.data
    });
  }

  /**
   * 加载自定义规则
   */
  private static async loadCustomRules(): Promise<void> {
    const result = await chrome.storage.local.get('dlp_custom_rules');
    const customRules = result.dlp_custom_rules || [];
    
    // 合并默认规则和自定义规则，避免重复
    const existingIds = new Set(this.DEFAULT_RULES.map(r => r.id));
    const uniqueCustomRules = customRules.filter((rule: DataLeakRule) => !existingIds.has(rule.id));
    
    this.rules = [...this.DEFAULT_RULES, ...uniqueCustomRules];
  }

  /**
   * 保存自定义规则
   */
  private static async saveCustomRules(): Promise<void> {
    // 只保存自定义规则，默认规则不需要保存
    const defaultRuleIds = new Set(this.DEFAULT_RULES.map(r => r.id));
    const customRules = this.rules.filter(rule => !defaultRuleIds.has(rule.id));
    
    await chrome.storage.local.set({
      dlp_custom_rules: customRules
    });
  }

  /**
   * 加载事件历史
   */
  private static async loadIncidentHistory(): Promise<void> {
    const result = await chrome.storage.local.get('dlp_incident_history');
    this.incidents = result.dlp_incident_history || [];
  }

  /**
   * 保存事件历史
   */
  private static async saveIncidentHistory(): Promise<void> {
    // 只保存最近1000个事件
    const recentIncidents = this.incidents.slice(-1000);
    
    await chrome.storage.local.set({
      dlp_incident_history: recentIncidents
    });
    
    this.incidents = recentIncidents;
  }

  /**
   * 获取所有规则
   */
  static getRules(): DataLeakRule[] {
    return [...this.rules];
  }

  /**
   * 获取所有事件
   */
  static getIncidents(): DataLeakIncident[] {
    return [...this.incidents];
  }

  /**
   * 清理历史数据
   */
  static async clearHistory(): Promise<void> {
    this.incidents = [];
    await chrome.storage.local.remove(['dlp_incident_history', 'dlp_security_log']);
  }

  /**
   * 获取安全日志
   */
  static async getSecurityLog(): Promise<any[]> {
    const result = await chrome.storage.local.get('dlp_security_log');
    return result.dlp_security_log || [];
  }
}