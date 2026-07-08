/**
 * 生成 XMind 示例模板文件
 * 包含 3 个带星标的测试用例，供 file-importer.js 解析测试
 */
const AdmZip = require('adm-zip');
const { XMLBuilder } = require('fast-xml-parser');
const path = require('path');
const fs = require('fs');

const specsDir = path.resolve(__dirname, '..', 'specs');
if (!fs.existsSync(specsDir)) fs.mkdirSync(specsDir, { recursive: true });

// XMind XML 结构
function buildXMindXml() {
  return {
    '?xml': { '@_version': '1.0', '@_encoding': 'UTF-8' },
    'xmap-content': {
      '@_xmlns': 'urn:xmind:xmap:xmlns:content:2.0',
      '@_xmlns:fo': '',
      '@_xmlns:svg': '',
      '@_xmlns:xhtml': '',
      '@_xmlns:xlink': '',
      sheet: [
        {
          '@_id': 'sheet-root',
          '@_theme': 'theme-default',
          topic: {
            '@_id': 'topic-root',
            title: { '#text': '登录功能测试' },
            children: {
              topics: {
                '@_type': 'attached',
                topic: [
                  // ===== TC-001: 登录成功 =====
                  {
                    '@_id': 'topic-tc1',
                    title: { '#text': 'TC-001 登录成功-正确账号密码' },
                    'marker-refs': {
                      'marker-ref': { '@_marker-id': 'star-red' }
                    },
                    children: {
                      topics: {
                        '@_type': 'attached',
                        topic: [
                          {
                            '@_id': 'topic-tc1-step1',
                            title: { '#text': '打开浏览器访问登录页' },
                            children: {
                              topics: {
                                '@_type': 'attached',
                                topic: {
                                  '@_id': 'topic-tc1-exp1',
                                  title: { '#text': '页面正常加载' }
                                }
                              }
                            }
                          },
                          {
                            '@_id': 'topic-tc1-step2',
                            title: { '#text': '输入用户名 admin' }
                          },
                          {
                            '@_id': 'topic-tc1-step3',
                            title: { '#text': '输入密码 1' }
                          },
                          {
                            '@_id': 'topic-tc1-step4',
                            title: { '#text': '点击「登录」按钮' },
                            children: {
                              topics: {
                                '@_type': 'attached',
                                topic: [
                                  {
                                    '@_id': 'topic-tc1-exp2',
                                    title: { '#text': '页面跳转到首页' }
                                  },
                                  {
                                    '@_id': 'topic-tc1-exp3',
                                    title: { '#text': '右上角显示当前用户名' }
                                  }
                                ]
                              }
                            }
                          }
                        ]
                      }
                    }
                  },
                  // ===== TC-002: 登录失败 =====
                  {
                    '@_id': 'topic-tc2',
                    title: { '#text': 'TC-002 登录失败-空密码' },
                    'marker-refs': {
                      'marker-ref': { '@_marker-id': 'star-blue' }
                    },
                    children: {
                      topics: {
                        '@_type': 'attached',
                        topic: [
                          {
                            '@_id': 'topic-tc2-step1',
                            title: { '#text': '打开登录页' }
                          },
                          {
                            '@_id': 'topic-tc2-step2',
                            title: { '#text': '输入用户名 admin' }
                          },
                          {
                            '@_id': 'topic-tc2-step3',
                            title: { '#text': '密码留空，点击「登录」' },
                            children: {
                              topics: {
                                '@_type': 'attached',
                                topic: [
                                  {
                                    '@_id': 'topic-tc2-exp1',
                                    title: { '#text': '停留在登录页' }
                                  },
                                  {
                                    '@_id': 'topic-tc2-exp2',
                                    title: { '#text': '提示「请输入密码」' }
                                  }
                                ]
                              }
                            }
                          }
                        ]
                      }
                    }
                  },
                  // ===== TC-003: 菜单导航 =====
                  {
                    '@_id': 'topic-tc3',
                    title: { '#text': 'TC-003 菜单导航-系统管理' },
                    'marker-refs': {
                      'marker-ref': { '@_marker-id': 'star-yellow' }
                    },
                    children: {
                      topics: {
                        '@_type': 'attached',
                        topic: [
                          {
                            '@_id': 'topic-tc3-step1',
                            title: { '#text': '登录系统' }
                          },
                          {
                            '@_id': 'topic-tc3-step2',
                            title: { '#text': '点击左侧「系统管理」菜单' }
                          },
                          {
                            '@_id': 'topic-tc3-step3',
                            title: { '#text': '点击「用户管理」子菜单' },
                            children: {
                              topics: {
                                '@_type': 'attached',
                                topic: [
                                  {
                                    '@_id': 'topic-tc3-exp1',
                                    title: { '#text': '右侧显示用户列表' }
                                  },
                                  {
                                    '@_id': 'topic-tc3-exp2',
                                    title: { '#text': '列表包含增删改按钮' }
                                  }
                                ]
                              }
                            }
                          }
                        ]
                      }
                    }
                  }
                ]
              }
            }
          }
        }
      ]
    }
  };
}

// 构建 XML
const builder = new XMLBuilder({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  format: true,
  suppressEmptyNode: true,
  processEntities: false,
});

const xmlObj = buildXMindXml();
const xmlBody = builder.build(xmlObj);
const xmlContent = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n' + xmlBody;

// 创建 XMind zip 文件
const zip = new AdmZip();
zip.addFile('content.xml', Buffer.from(xmlContent, 'utf-8'));
zip.addFile('meta.xml', Buffer.from(
  '<?xml version="1.0" encoding="UTF-8" standalone="no"?>' +
  '<meta><creator><name>Auto Testing</name></creator></meta>',
  'utf-8'
));
zip.addFile('META-INF/manifest.xml', Buffer.from(
  '<?xml version="1.0" encoding="UTF-8" standalone="no"?>' +
  '<manifest xmlns="urn:xmind:xmap:xmlns:manifest:1.0">' +
  '<file-entry full-path="content.xml" media-type="text/xml"/>' +
  '</manifest>',
  'utf-8'
));

const xmindPath = path.join(specsDir, 'xmind-template.xmind');
zip.writeZip(xmindPath);
console.log('XMind 模板已生成: ' + xmindPath);
console.log('  - 包含 3 个带星标的测试用例');
console.log('  - star-red (高优先级) / star-blue (中) / star-yellow (低)');
