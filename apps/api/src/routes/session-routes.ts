import { Router } from 'express';
import { SessionController } from '../controllers/session-controller';

const router: Router = Router();

router.post('/', SessionController.create);
router.get('/:sessionId', SessionController.get);
router.delete('/:sessionId', SessionController.revoke);
router.get('/:sessionId/content', SessionController.getContent);

export default router;
