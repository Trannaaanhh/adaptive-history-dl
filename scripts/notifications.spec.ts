import {test, expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import type {AuthUser} from '../frontend/packages/shared-types';
const site=(url:string)=>url.replace(/localhost:300([0-3])/,(_,n)=>'localhost:'+((Number(process.env.NOTIFICATION_BROWSER_PORT)||3000)+Number(n)));
const fixturePath = process.env.NOTIFICATION_BROWSER_FIXTURE;
test.describe('notification UI against isolated PostgreSQL API', () => {
  test.skip(!fixturePath, 'Set NOTIFICATION_BROWSER_FIXTURE after starting the isolated test API');
  test.describe.configure({mode:'serial'});
  const fixture: {ids:Record<string,string>;users:Record<string,{access_token:string;user:AuthUser}>} = fixturePath ? JSON.parse(readFileSync(fixturePath,'utf8')) : {ids:{},users:{}};
  const api = process.env.NOTIFICATION_BROWSER_API || 'http://localhost:18080';
  for (const [name, url, user] of [
    ['Shell', 'http://localhost:3000/', 'student'],
    ['Portal', 'http://localhost:3001/?tab=dashboard', 'student'],
    ['Teacher', 'http://localhost:3002/?tab=dashboard', 'teacher'],
    ['Admin', 'http://localhost:3003/?tab=dashboard', 'admin'],
    ['Parent', 'http://localhost:3001/?tab=dashboard', 'guardian'],
    ['Shell hosting Portal', 'http://localhost:3000/?view=workspace&tab=dashboard', 'student'],
    ['Shell hosting Teacher', 'http://localhost:3000/?view=workspace&tab=dashboard', 'teacher'],
    ['Shell hosting Admin', 'http://localhost:3000/?view=workspace&tab=dashboard', 'admin'],
  ]) {
    test(`${name} renders exactly one accessible bell and a real inbox`, async ({page}) => {
      const session = fixture.users[user];
      await page.addInitScript(({session,api}) => {
        (window as unknown as {__CORE_API_URL__:string}).__CORE_API_URL__ = api;
        localStorage.setItem('ah_access_token',session.access_token);
        localStorage.setItem('ah_user',JSON.stringify(session.user));
      }, {session,api});
      await page.goto(site(url));
      if(name.startsWith('Shell hosting'))await expect(page.locator('[data-active-tab="dashboard"]')).toBeVisible();
      const bell = page.getByRole('button',{name:/^Thông báo/});
      await expect(bell).toHaveCount(1);
      await expect(bell).not.toHaveAccessibleName(/chưa cập nhật/);
      await bell.click();
      const dialog = page.getByRole('dialog',{name:'Thông báo',exact:true});
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole('status')).toHaveCount(0);
      await expect(dialog.locator('li').first()).toBeVisible();
      const desktopBox = await dialog.boundingBox();
      expect(desktopBox!.x).toBeGreaterThanOrEqual(0);
      expect(desktopBox!.x + desktopBox!.width).toBeLessThanOrEqual(1281);
      if (name === 'Shell') await page.screenshot({path:'test-results/notifications-desktop.png'});
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0); await expect(bell).toBeFocused();
      await page.setViewportSize({width:390,height:844});
      await bell.click(); await expect(dialog).toBeVisible();
      const box = await dialog.boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(0); expect(box!.x + box!.width).toBeLessThanOrEqual(391);
      if (name === 'Portal') {
        await expect(dialog.getByText('Trang 1/2')).toBeVisible();
        await dialog.getByRole('button',{name:'Sau',exact:true}).click();
        await expect(dialog.getByText('Trang 2/2')).toBeVisible();
        await dialog.getByRole('button',{name:'Trước',exact:true}).click();
        await expect(dialog.getByText('Trang 1/2')).toBeVisible();
        const unread = dialog.locator('li.is-unread'); const before = await unread.count();
        await unread.first().getByRole('button',{name:'Đánh dấu đã đọc',exact:true}).click();
        await expect(unread).toHaveCount(before-1);
      }
      const item = dialog.locator('li').first();
      await item.locator('.notification-item__open').click();
      await expect(dialog).toHaveCount(0);
      await expect(page).toHaveURL(user==='admin'?/tab=content-review/:user==='teacher'?/tab=assignments/:user==='guardian'?/tab=dashboard/:/tab=my-classes/);
      if (user === 'teacher') await expect(page).toHaveURL(new RegExp('assignmentId='+fixture.ids.assignment));
      if (user === 'teacher') await expect(page.getByRole('heading',{name:'Browser assignment',level:3,exact:true})).toBeVisible();
      if (user === 'admin') await expect(page).toHaveURL(new RegExp('documentId='+fixture.ids.document));
      await expect(page.getByRole('button',{name:/^Thông báo/})).toHaveCount(1);
      if (user === 'admin') {
        const review = page.locator('.bulk-review').first();
        await review.getByLabel('Tìm tài liệu',{exact:true}).fill('no matching fixture');
        await expect(review.locator('.bulk-review-item')).toHaveCount(0);
        await page.getByRole('button',{name:/^Thông báo/}).click();
        await page.getByRole('dialog',{name:'Thông báo',exact:true}).locator('.notification-item__open').first().click();
        await expect(review.locator('.bulk-review-item')).toHaveCount(1);
      }
      if (user === 'teacher') {
        await page.getByRole('button',{name:/^Thông báo/}).click();
        await page.getByRole('dialog',{name:'Thông báo',exact:true}).locator('.notification-item__open').first().click();
        await expect(page.getByRole('heading',{name:'Browser assignment',level:3,exact:true})).toBeVisible();
      }
    });
  }

  test('empty, loading, failure/retry and mark-all states', async ({page}) => {
    const session=fixture.users.parent;
    await page.addInitScript(({session,api})=>{(window as unknown as {__CORE_API_URL__:string}).__CORE_API_URL__=api;localStorage.setItem('ah_access_token',session.access_token);localStorage.setItem('ah_user',JSON.stringify(session.user));},{session,api});
    await page.goto(site('http://localhost:3000/'));
    await page.route('**/api/v1/notifications?*', async route => {
      await new Promise(resolve=>setTimeout(resolve,300)); await route.abort('failed');
    });
    await page.getByRole('button',{name:/^Thông báo/}).click();
    const dialog=page.getByRole('dialog',{name:'Thông báo',exact:true});
    await expect(dialog.getByRole('status')).toBeVisible();
    await expect(dialog.getByRole('alert')).toBeVisible();
    await page.unroute('**/api/v1/notifications?*');
    await dialog.getByRole('button',{name:'Thử lại'}).click();
    await expect(dialog.getByText('Bạn chưa có thông báo.')).toBeVisible();
  });

  test('mark all read persists on the real API', async ({page}) => {
    const session=fixture.users.student;
    await page.addInitScript(({session,api})=>{(window as unknown as {__CORE_API_URL__:string}).__CORE_API_URL__=api;localStorage.setItem('ah_access_token',session.access_token);localStorage.setItem('ah_user',JSON.stringify(session.user));},{session,api});
    await page.goto(site('http://localhost:3000/'));
    await page.getByRole('button',{name:/^Thông báo/}).click();
    const dialog=page.getByRole('dialog',{name:'Thông báo',exact:true});
    await dialog.getByRole('button',{name:'Đánh dấu tất cả đã đọc',exact:true}).click();
    await expect(page.getByRole('button',{name:'Thông báo, 0 chưa đọc',exact:true})).toBeVisible();
    await expect(dialog.locator('li.is-unread')).toHaveCount(0);
    await page.setViewportSize({width:390,height:844});
    await page.screenshot({path:'test-results/notifications-mobile.png'});
  });

  for(const count of [0,1,99,100]){
    test(`badge ${count} retains bell geometry and theme`,async({page})=>{
      test.skip(!fixture.users['badge'+count],'Compose badge fixtures required');
      const session=fixture.users['badge'+count];
      await page.addInitScript(({session,api})=>{(window as unknown as {__CORE_API_URL__:string}).__CORE_API_URL__=api;localStorage.setItem('ah_access_token',session.access_token);localStorage.setItem('ah_user',JSON.stringify(session.user));},{session,api});
      await page.goto(site('http://localhost:3000/'));
      const bell=page.getByRole('button',{name:`Thông báo, ${count} chưa đọc`,exact:true});
      await expect(bell).toBeVisible();
      const box=await bell.boundingBox();expect(box!.width).toBe(44);expect(box!.height).toBe(44);
      const color=await bell.evaluate(node=>getComputedStyle(node).color);
      if(count)await expect(page.locator('.notification-badge')).toHaveText(count>99?'99+':String(count));
      else await expect(page.locator('.notification-badge')).toHaveCount(0);
      for(const width of [1280,768,390]){
        await page.setViewportSize({width,height:844});await bell.click();
        const dropdown=page.getByRole('dialog',{name:'Thông báo',exact:true});await expect(dropdown).toBeVisible();
        const rect=await dropdown.boundingBox();expect(rect!.x).toBeGreaterThanOrEqual(0);expect(rect!.x+rect!.width).toBeLessThanOrEqual(width+1);
        await page.keyboard.press('Escape');
      }
      if(count===100){
        await bell.click();await page.getByRole('dialog',{name:'Thông báo',exact:true}).getByRole('button',{name:'Đánh dấu tất cả đã đọc',exact:true}).click();
        await expect(page.locator('.notification-badge')).toHaveCount(0);
        const readBell=page.getByRole('button',{name:'Thông báo, 0 chưa đọc',exact:true});
        expect(await readBell.evaluate(node=>getComputedStyle(node).color)).toBe(color);
        const after=await readBell.boundingBox();expect(after!.width).toBe(box!.width);expect(after!.height).toBe(box!.height);
      }
    });
  }

  test('full history filters, reloads, and shares one polling source',async({page})=>{
    const session=fixture.users.badge99;test.skip(!session,'Compose badge fixture required');
    await page.addInitScript(({session,api})=>{(window as unknown as {__CORE_API_URL__:string}).__CORE_API_URL__=api;localStorage.setItem('ah_access_token',session.access_token);localStorage.setItem('ah_user',JSON.stringify(session.user));},{session,api});
    let counts=0;page.on('request',r=>{if(r.url().endsWith('/notifications/unread-count'))counts++;});
    await page.goto(site('http://localhost:3000/'));
    await expect(page.getByRole('button',{name:'Thông báo, 99 chưa đọc',exact:true})).toBeVisible();
    const initial=counts;
    await page.getByRole('button',{name:/^Thông báo/}).click();
    await page.getByRole('button',{name:'Xem toàn bộ thông báo',exact:true}).click();
    await expect(page.getByRole('heading',{name:'Thông báo của bạn',exact:true})).toBeVisible();
    await expect(page.getByRole('button',{name:/^Thông báo,/})).toHaveCount(1);
    await page.getByRole('combobox',{name:'Trạng thái thông báo',exact:true}).selectOption('unread');
    const history=page.getByRole('region',{name:'Lịch sử thông báo',exact:true});
    await expect(history.locator('article').first()).toBeVisible();
    await history.getByRole('button',{name:'Đánh dấu đã đọc',exact:true}).first().click();
    await expect(page.getByRole('button',{name:'Thông báo, 98 chưa đọc',exact:true})).toBeVisible();
    expect(counts-initial).toBeLessThan(5);
    await page.reload();await expect(page.getByRole('button',{name:'Thông báo, 98 chưa đọc',exact:true})).toBeVisible();
  });

  test('anonymous pages never poll notifications',async({page})=>{
    let requests=0;page.on('request',r=>{if(r.url().includes('/api/v1/notifications'))requests++;});
    await page.goto(site('http://localhost:3000/'));await expect(page.locator('.notification-bell')).toHaveCount(0);
    await page.waitForTimeout(500);expect(requests).toBe(0);
  });
});
